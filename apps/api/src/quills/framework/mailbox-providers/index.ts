import { randomUUID } from "node:crypto";
import type { EmailMailboxId } from "@kaneo/ids";
import { eq } from "drizzle-orm";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import { emailMailboxes } from "../../../database/quills/schema/email-mailboxes";
import type { MailboxProvider } from "../../../database/quills/types";
import {
  openMailboxCredentials,
  sealMailboxCredentials,
} from "../mailbox-crypto";
import {
  acquireMailboxRefreshLease,
  releaseMailboxRefreshLease,
} from "../platform-reads";
import { gmailAdapter, refreshGmailToken } from "./gmail";
import { imapAdapter } from "./imap";
import { microsoft365Adapter, refreshM365Token } from "./microsoft365";
import {
  type MailboxAdapterContext,
  type MailboxCredentials,
  type MailboxOAuthCredentials,
  type MailboxProviderAdapter,
  MailboxProviderError,
} from "./types";

const TOKEN_REFRESH_SKEW_MS = 120_000;
const REFRESH_LEASE_TTL_MS = 30_000;

export function getMailboxAdapter(
  provider: MailboxProvider,
): MailboxProviderAdapter {
  if (provider === "gmail") return gmailAdapter;
  if (provider === "microsoft365") return microsoft365Adapter;
  return imapAdapter;
}

const inProcessRefreshes = new Map<string, Promise<MailboxOAuthCredentials>>();

const acquireRefreshLease = (mailboxId: EmailMailboxId, owner: string) =>
  acquireMailboxRefreshLease(
    `mailbox-token-refresh:${mailboxId}`,
    owner,
    REFRESH_LEASE_TTL_MS,
  );

const releaseRefreshLease = (mailboxId: EmailMailboxId, owner: string) =>
  releaseMailboxRefreshLease(`mailbox-token-refresh:${mailboxId}`, owner);

async function readLatestOAuthCreds(
  workspaceId: string,
  mailboxId: EmailMailboxId,
): Promise<MailboxOAuthCredentials | null> {
  const [row] = await withQuillsSystemWorkspace(workspaceId, (tx) =>
    tx
      .select({ encryptedCredentials: emailMailboxes.encryptedCredentials })
      .from(emailMailboxes)
      .where(eq(emailMailboxes.id, mailboxId))
      .limit(1),
  );
  if (!row?.encryptedCredentials) return null;
  const opened = openMailboxCredentials<MailboxCredentials>(
    { workspaceId, mailboxId },
    row.encryptedCredentials,
  );
  if (!opened) return null;
  return opened.credentials.kind === "oauth" ? opened.credentials : null;
}

function isFreshAfterCurrent(
  latest: MailboxOAuthCredentials | null,
  current: MailboxOAuthCredentials,
): latest is MailboxOAuthCredentials {
  return Boolean(
    latest &&
    latest.accessToken !== current.accessToken &&
    Date.parse(latest.expiresAt) - Date.now() > TOKEN_REFRESH_SKEW_MS,
  );
}

async function waitForRefreshLease(args: {
  workspaceId: string;
  mailboxId: EmailMailboxId;
  current: MailboxOAuthCredentials;
  owner: string;
}): Promise<
  { kind: "acquired" } | { kind: "refreshed"; creds: MailboxOAuthCredentials }
> {
  for (let attempt = 0; attempt < 20; attempt++) {
    if (await acquireRefreshLease(args.mailboxId, args.owner)) {
      return { kind: "acquired" };
    }
    await new Promise((r) => setTimeout(r, 100));
    const latest = await readLatestOAuthCreds(args.workspaceId, args.mailboxId);
    if (isFreshAfterCurrent(latest, args.current)) {
      return { kind: "refreshed", creds: latest };
    }
  }
  throw new MailboxProviderError("Timed out waiting for token refresh lease", {
    code: "network",
    recoverable: true,
  });
}

/**
 * Single-flight OAuth token refresh serialized across concurrent workers and processes
 * via `public.job_lease` (`mailbox-token-refresh:<mailboxId>`, 30s TTL) (#301 / FreeScout).
 */
export async function refreshMailboxOAuthTokenSingleFlight(args: {
  workspaceId: string;
  mailboxId: EmailMailboxId;
  provider: "gmail" | "microsoft365";
  tenantId?: string;
  current: MailboxOAuthCredentials;
  force?: boolean;
}): Promise<MailboxOAuthCredentials> {
  const expiresMs = Date.parse(args.current.expiresAt);
  if (
    !args.force &&
    Number.isFinite(expiresMs) &&
    expiresMs - Date.now() > TOKEN_REFRESH_SKEW_MS
  ) {
    return args.current;
  }

  const key = `${args.workspaceId}:${args.mailboxId}`;
  const inflight = inProcessRefreshes.get(key);
  if (inflight) return inflight;

  const task = runDistributedRefresh(args).finally(() => {
    inProcessRefreshes.delete(key);
  });
  inProcessRefreshes.set(key, task);
  return task;
}

async function runDistributedRefresh(args: {
  workspaceId: string;
  mailboxId: EmailMailboxId;
  provider: "gmail" | "microsoft365";
  tenantId?: string;
  current: MailboxOAuthCredentials;
  force?: boolean;
}): Promise<MailboxOAuthCredentials> {
  const owner = randomUUID();
  const lease = await waitForRefreshLease({
    workspaceId: args.workspaceId,
    mailboxId: args.mailboxId,
    current: args.current,
    owner,
  });
  if (lease.kind === "refreshed") return lease.creds;

  try {
    const latest =
      (await readLatestOAuthCreds(args.workspaceId, args.mailboxId)) ??
      args.current;
    if (!args.force && isFreshAfterCurrent(latest, args.current)) {
      return latest;
    }
    const refreshed =
      args.provider === "gmail"
        ? await refreshGmailToken(latest)
        : await refreshM365Token(latest, args.tenantId);

    const sealed = sealMailboxCredentials(
      { workspaceId: args.workspaceId, mailboxId: args.mailboxId },
      refreshed,
    );
    await withQuillsSystemWorkspace(args.workspaceId, (tx) =>
      tx
        .update(emailMailboxes)
        .set({ encryptedCredentials: sealed, updatedAt: new Date() })
        .where(eq(emailMailboxes.id, args.mailboxId)),
    );
    return refreshed;
  } finally {
    await releaseRefreshLease(args.mailboxId, owner);
  }
}

/**
 * Executes a provider adapter call with proactive OAuth refresh + automatic 401 single-flight retry.
 */
export async function withFreshMailboxAuth<T>(
  ctx: MailboxAdapterContext,
  fn: (freshCtx: MailboxAdapterContext) => Promise<T>,
): Promise<T> {
  if (ctx.credentials.kind !== "oauth" || ctx.provider === "imap") {
    return fn(ctx);
  }
  const activeCreds = await refreshMailboxOAuthTokenSingleFlight({
    workspaceId: ctx.workspaceId,
    mailboxId: ctx.mailboxId,
    provider: ctx.provider,
    tenantId: ctx.providerConfig.tenantId,
    current: ctx.credentials,
  });
  try {
    return await fn({ ...ctx, credentials: activeCreds });
  } catch (error) {
    if (
      error instanceof MailboxProviderError &&
      error.code === "auth_expired"
    ) {
      const retriedCreds = await refreshMailboxOAuthTokenSingleFlight({
        workspaceId: ctx.workspaceId,
        mailboxId: ctx.mailboxId,
        provider: ctx.provider,
        tenantId: ctx.providerConfig.tenantId,
        current: activeCreds,
        force: true,
      });
      return fn({ ...ctx, credentials: retriedCreds });
    }
    throw error;
  }
}
