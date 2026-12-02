import type { EmailMailboxId } from "@kaneo/ids";
import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { emailMailboxes } from "../../database/quills/schema/email-mailboxes";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  discoverM365Folders,
  exchangeGmailCode,
  exchangeM365Code,
  sealMailboxCredentials,
} from "../framework/mailbox-bridge";
import { oauthFailureOutcome, oauthResultUrl } from "../framework/oauth-result";
import { mailboxOAuthState, type Located } from "../framework/signed";
import { mailboxOAuthRedirectUri } from "./schemas";

const callbackParams = z.object({
  provider: z.enum(["gmail", "microsoft365"]),
});

const callbackQuery = z.object({
  code: z.string().min(1).max(4000).optional(),
  state: z.string().min(1).max(4000),
  error: z.string().max(200).optional(),
});

const callbackResponse = z.object({
  status: z.enum(["connected", "already_used"]),
  mailboxId: z.string().nullable(),
});

const providerLabel = (provider: "gmail" | "microsoft365") =>
  provider === "gmail" ? "Gmail Mailbox" : "Microsoft 365 Mailbox";

async function teammatePrincipalId(db: Database, userId: string) {
  const [row] = await db
    .select({ id: principal.id })
    .from(principal)
    .where(eq(principal.kaneoUserId, userId))
    .limit(1);
  if (!row) {
    throw new HTTPException(403, { message: "Insufficient permission" });
  }
  return row.id;
}

async function reconnectOAuthMailbox(
  db: Database,
  args: {
    workspaceId: string;
    reconnectId: EmailMailboxId;
    emailAddress: string;
    credentials: object;
    now: Date;
  },
) {
  const [existing] = await db
    .select()
    .from(emailMailboxes)
    .where(eq(emailMailboxes.id, args.reconnectId))
    .for("update");
  if (!existing) {
    throw new HTTPException(404, { message: "Mailbox not found" });
  }
  if (existing.emailAddress.toLowerCase() !== args.emailAddress.toLowerCase()) {
    throw new HTTPException(409, {
      message: "Reconnected account email does not match this mailbox.",
    });
  }
  const sealed = sealMailboxCredentials(
    { workspaceId: args.workspaceId, mailboxId: existing.id },
    args.credentials,
  );
  await db
    .update(emailMailboxes)
    .set({
      encryptedCredentials: sealed,
      status: "active",
      lastErrorCode: null,
      consecutiveFailures: 0,
      disconnectedAt: null,
      nextPollAt: args.now,
      updatedAt: args.now,
    })
    .where(eq(emailMailboxes.id, existing.id));
  return { status: "connected" as const, mailboxId: existing.id };
}

async function insertOAuthMailbox(
  db: Database,
  args: {
    workspaceId: string;
    provider: "gmail" | "microsoft365";
    accountKind: "shared" | "private";
    ownerPrincipalId: Awaited<ReturnType<typeof teammatePrincipalId>>;
    emailAddress: string;
    credentials: object;
    providerConfig: Record<string, unknown>;
    now: Date;
  },
) {
  let created: { id: EmailMailboxId } | undefined;
  try {
    [created] = await db
      .insert(emailMailboxes)
      .values({
        provider: args.provider,
        accountKind: args.accountKind,
        ownerPrincipalId:
          args.accountKind === "private" ? args.ownerPrincipalId : null,
        emailAddress: args.emailAddress,
        displayName: args.emailAddress,
        status: "active",
        aiEnabled: false,
        providerConfig: args.providerConfig,
        nextPollAt: args.now,
        syncStallAt: new Date(args.now.getTime() + 60 * 60_000),
        createdAt: args.now,
        updatedAt: args.now,
      })
      .returning({ id: emailMailboxes.id });
  } catch (error) {
    const code =
      (error as { code?: string; cause?: { code?: string } })?.code ??
      (error as { cause?: { code?: string } })?.cause?.code;
    if (code === "23505") {
      throw new HTTPException(409, {
        message: "This mailbox is already connected.",
      });
    }
    throw error;
  }

  const sealed = sealMailboxCredentials(
    { workspaceId: args.workspaceId, mailboxId: created!.id },
    args.credentials,
  );
  await db
    .update(emailMailboxes)
    .set({ encryptedCredentials: sealed })
    .where(and(eq(emailMailboxes.id, created!.id)));

  return { status: "connected" as const, mailboxId: created!.id };
}

const mailboxCallbackRoute = defineQuillsRoute({
  audience: "signed",
  verifier: mailboxOAuthState,
  method: "get",
  path: "/signed/mailboxes/{provider}/callback",
  operationId: "completeQuillsMailboxOAuthCallback",
  summary: "Complete Gmail or Microsoft 365 mailbox OAuth connection",
  description:
    "Verifies the domain-separated HMAC state, exchanges the PKCE authorization code outside any database transaction, seals tokens bound to (workspaceId, mailboxId), and redirects to the fixed OAuth result page.",
  action: "update",
  params: callbackParams,
  query: callbackQuery,
  response: callbackResponse,
  responseDescription: "Mailbox OAuth connection result",
  errors: {
    400: "Provider denied authorization or missing code",
    401: "Invalid or expired state or session mismatch",
    403: "Insufficient permission",
    409: "Reconnect email mismatch or duplicate mailbox",
  },
  replay: { status: "already_used", mailboxId: null },
  redirect: {
    success: (result, { params }) =>
      oauthResultUrl(result.status, providerLabel(params.provider)),
    failure: (status, { params }) =>
      oauthResultUrl(
        oauthFailureOutcome(status),
        providerLabel(params.provider),
      ),
  },
  actor: (db, located: Located) =>
    teammatePrincipalId(db, located.claims?.userId ?? ""),
  event: (_input, result) =>
    result.mailboxId
      ? {
          type: "mailbox.connected",
          entityType: "email_mailbox",
          entityId: result.mailboxId,
        }
      : false,
  prepare: async ({ workspaceId, query, located }) => {
    if (query.error || !query.code) {
      throw new HTTPException(400, {
        message: "Mailbox authorization was denied or incomplete.",
      });
    }
    return {
      workspaceId,
      code: query.code,
      claims: located.claims ?? {},
    };
  },
  call: async (prepared, { params }) => {
    const claims = prepared.claims;
    const codeVerifier = claims.codeVerifier ?? "";
    const redirectUri = mailboxOAuthRedirectUri(params.provider);
    if (params.provider === "gmail") {
      return {
        ...(await exchangeGmailCode({
          code: prepared.code,
          codeVerifier,
          redirectUri,
        })),
        folders: undefined,
      };
    }
    const exchanged = await exchangeM365Code({
      code: prepared.code,
      codeVerifier,
      redirectUri,
      tenantId: claims.tenantId,
    });
    const folders = await discoverM365Folders({
      workspaceId: prepared.workspaceId,
      mailboxId: "mbx_00000000000000000000000000" as EmailMailboxId,
      provider: "microsoft365",
      emailAddress: exchanged.emailAddress,
      credentials: exchanged.credentials,
      providerConfig: {
        tenantId: claims.tenantId,
        mailboxPath: claims.mailboxPath || "/me",
      },
      cursor: {},
      maxMessages: 1,
    });
    return { ...exchanged, folders };
  },
  handler: async ({ db, workspaceId, params, located, called }) => {
    const claims = located.claims ?? {};
    const ownerPrincipalId = await teammatePrincipalId(db, claims.userId ?? "");
    const accountKind = claims.accountKind === "private" ? "private" : "shared";
    const reconnectId = claims.reconnectMailboxId as EmailMailboxId | undefined;
    const now = new Date();
    if (reconnectId) {
      return reconnectOAuthMailbox(db, {
        workspaceId,
        reconnectId,
        emailAddress: called.emailAddress,
        credentials: called.credentials,
        now,
      });
    }
    return insertOAuthMailbox(db, {
      workspaceId,
      provider: params.provider,
      accountKind,
      ownerPrincipalId,
      emailAddress: called.emailAddress,
      credentials: called.credentials,
      providerConfig: {
        ...(claims.tenantId ? { tenantId: claims.tenantId } : {}),
        ...(claims.mailboxPath ? { mailboxPath: claims.mailboxPath } : {}),
        ...(called.folders ? { folderOverrides: called.folders } : {}),
      },
      now,
    });
  },
});

export const mailboxOAuthCallback = apiRouter().openapi(
  ...mailboxCallbackRoute,
);
