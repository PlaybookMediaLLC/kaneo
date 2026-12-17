import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { isValidTypeId } from "@kaneo/ids";
import { APIError } from "better-auth/api";
import { and, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import {
  QuillsWorkspaceUnavailable,
  withQuillsAudience,
  type Database,
} from "../../database/quills/client";
import {
  principal,
  settings,
  user as customer,
} from "../../database/quills/schema/auth";
import { rateBucket, kvStore } from "../../database/quills/schema/kv";
import { portalInvites } from "../../database/quills/schema/portal-invites";
import { segments, userSegments } from "../../database/quills/schema/segments";
import { readClientIp } from "../../utils/client-ip";
import type { ChangeActor } from "../events";
import { normalizeDomain } from "../operations/normalize-domain";
import {
  memberQuillsActions,
  isMemberOfNamedWorkspace,
  tokenCustomerOfNamedWorkspace,
} from "./platform-reads";
import { readPortalSignIn } from "./portal-sign-in";

// One resolver per audience that is not a teammate. A resolver reads the caller's credential
// from the request, then, inside the scoped transaction, returns the customer principal (or
// none) that the handler acts for. A teammate on a portal route is a customer here: this module
// never creates a teammate principal or gives the visitor teammate access. The signed write
// author check validates only the proposed sender, outside the audience transaction.

export type QuillsAudience = "portal" | "widget" | "public";

/** The signed-in Kaneo account behind a portal request (decision D1). */
export type PortalAccount = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  /** A member of the named workspace. Only the private-portal team grant reads it. */
  member: boolean;
  /**
   * The workspace customer that portal token sign-in created this account for (gaps G-17, G-24),
   * from the account's own Kaneo login record. Request callers only; null for any other account.
   */
  tokenCustomerId?: string | null;
};

export type QuillsCaller = {
  /**
   * The caller's customer principal. Null for public, for a portal account with no profile
   * here yet, and for a widget request without a live session.
   */
  principalId: PrincipalId | null;
  customerId: CustomerId | null;
  /** Portal only: the Kaneo account from the session. */
  account: PortalAccount | null;
  /** Widget only: SHA-256 hash of the validated bearer token; null unless widgetCaller succeeded. */
  sessionTokenHash?: string | null;
};

type PrincipalId = typeof principal.$inferSelect.id;
type CustomerId = typeof customer.$inferSelect.id;
type SegmentId = typeof segments.$inferSelect.id;
type Credentials = { account: PortalAccount | null; tokenHash: string | null };

const WIDGET_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Binds a widget session to the secret that verified its identify: rotation ends the session. */
const secretFingerprint = (secret: string) =>
  createHash("sha256").update(secret, "utf8").digest("hex").slice(0, 32);
const sessionValue = z.object({
  secret: z.string(),
  principalId: z.custom<PrincipalId>(
    (v) => typeof v === "string" && isValidTypeId(v, "principal"),
  ),
  customerId: z.custom<CustomerId>(
    (v) => typeof v === "string" && isValidTypeId(v, "user"),
  ),
});

export const hashToken = (token: string) =>
  createHash("sha256").update(token, "utf8").digest("hex");
const sessionKey = (tokenHash: string) => `widget:session:${tokenHash}`;

function bearer(c: Context) {
  const match = c.req.header("authorization")?.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}

async function portalAccount(
  c: Context,
  workspace: string,
): Promise<PortalAccount | null> {
  // Loaded on demand so that teammate routes and their tests never load Better Auth.
  const { getUserSession } = await import("../../utils/get-user-session");
  try {
    // getUserSession drops x-api-key: an API key never acts as a portal customer.
    const session = await getUserSession(c.req.raw.headers);
    if (!session?.user) return null;
    const { id, name, email, emailVerified, image } = session.user;
    const [member, tokenCustomerId] = await Promise.all([
      isMemberOfNamedWorkspace(workspace, id),
      tokenCustomerOfNamedWorkspace(workspace, id),
    ]);
    return {
      id,
      name: name || email.split("@")[0] || "Customer",
      email,
      emailVerified,
      image: image ?? null,
      member,
      tokenCustomerId,
    };
  } catch (error) {
    // A rejected credential is an anonymous caller; anything else is a server failure.
    if (
      error instanceof APIError &&
      typeof error.statusCode === "number" &&
      error.statusCode < 500
    )
      return null;
    throw error;
  }
}

/** Reads the audience's credential before the transaction. Never reads identity from input. */
export async function readCredentials(
  c: Context,
  audience: QuillsAudience,
  workspace: string,
): Promise<Credentials> {
  if (audience === "portal")
    return { account: await portalAccount(c, workspace), tokenHash: null };
  const token = audience === "widget" ? bearer(c) : null;
  return { account: null, tokenHash: token ? hashToken(token) : null };
}

/** The portal account's customer profile; with `ensure`, created when missing. */
export async function portalCaller(
  db: Database,
  account: PortalAccount,
  ensure: boolean,
) {
  const find = async () =>
    (
      await db
        .select({
          customerId: customer.id,
          principalId: principal.id,
          blockedAt: principal.blockedAt,
        })
        .from(customer)
        .leftJoin(principal, eq(principal.userId, customer.id))
        .where(eq(customer.kaneoUserId, account.id))
        .limit(1)
    )[0];
  let row = await find();
  // A token sign-in account takes over the widget profile it was created for, once: the votes and
  // conversations carry over. The customer_membership trigger accepts this link only for the account
  // that the session vouches for (migration 0036).
  if (!row && account.tokenCustomerId) {
    const linked = await db
      .update(customer)
      .set({ kaneoUserId: account.id })
      .where(
        and(
          eq(customer.id, account.tokenCustomerId as CustomerId),
          isNull(customer.kaneoUserId),
        ),
      )
      .returning({ id: customer.id });
    if (linked.length) row = await find();
  }
  if (ensure && !row?.principalId) {
    // The customer_membership trigger accepts this link only for the account the entry point vouched for.
    // A new profile carries no email. Only portal/widget-link.ts matches one by email: the account's verified email.
    if (!row)
      await db
        .insert(customer)
        .values({
          kaneoUserId: account.id,
          name: account.name,
          image: account.image,
        })
        .onConflictDoNothing();
    const linked = row ?? (await find());
    await db
      .insert(principal)
      .values({
        userId: linked!.customerId,
        role: "user",
        type: "user",
        displayName: account.name,
        avatarUrl: account.image,
        createdAt: new Date(),
      })
      .onConflictDoNothing();
    row = await find();
  }
  return row;
}

async function widgetCaller(db: Database, tokenHash: string) {
  const [stored] = await db
    .select({ value: kvStore.value })
    .from(kvStore)
    .where(
      and(
        eq(kvStore.workspaceKey, "_"),
        eq(kvStore.key, sessionKey(tokenHash)),
        gt(kvStore.expiresAt, sql`now()`),
      ),
    )
    .limit(1);
  const session = sessionValue.safeParse(stored?.value);
  if (!session.success) return undefined;
  // A session ends when the widget is turned off or its secret is rotated.
  const [config] = await db
    .select({
      widgetConfig: settings.widgetConfig,
      widgetSecret: settings.widgetSecret,
    })
    .from(settings)
    .limit(1);
  if (
    !config?.widgetSecret ||
    secretFingerprint(config.widgetSecret) !== session.data.secret ||
    !widgetEnabled(config.widgetConfig)
  )
    return undefined;
  const [row] = await db
    .select({ principalId: principal.id, blockedAt: principal.blockedAt })
    .from(principal)
    .where(
      and(
        eq(principal.id, session.data.principalId),
        eq(principal.userId, session.data.customerId),
      ),
    )
    .limit(1);
  return row && { ...row, customerId: session.data.customerId };
}

/**
 * The widget is on unless the workspace turned it off: only a stored `enabled: false` disables it.
 * An unreadable configuration fails closed.
 */
export function widgetEnabled(stored: string | null) {
  try {
    return (
      (JSON.parse(stored || "{}") as { enabled?: unknown } | null)?.enabled !==
      false
    );
  } catch {
    return false;
  }
}

/**
 * Stamps `settings.widgetInstalledFirstSeenAt` / `widgetInstalledLastSeenAt` once on first widget
 * traffic. The `IS NULL` predicate makes concurrent initial requests zero-row no-ops after lock
 * acquisition so the single workspace settings row sees no write amplification.
 */
export async function markWidgetFirstSeen(
  db: Database,
  settingsId: typeof settings.$inferSelect.id,
  firstSeenAt: Date | null,
) {
  if (firstSeenAt) return;
  await db
    .update(settings)
    .set({
      widgetInstalledFirstSeenAt: sql`coalesce(${settings.widgetInstalledFirstSeenAt}, now())`,
      widgetInstalledLastSeenAt: sql`now()`,
    })
    .where(
      and(
        eq(settings.id, settingsId),
        isNull(settings.widgetInstalledFirstSeenAt),
      ),
    );
}

async function signInMode(db: Database) {
  const [row] = await db
    .select({ portalConfig: settings.portalConfig })
    .from(settings)
    .limit(1);
  return readPortalSignIn(row?.portalConfig ?? null).mode;
}

/** Resolves the caller inside the scoped transaction. */
export async function resolveCaller(
  db: Database,
  audience: QuillsAudience,
  credentials: Credentials,
  rules: { signIn: boolean; ensureCustomer: boolean },
): Promise<QuillsCaller> {
  const caller: QuillsCaller = {
    principalId: null,
    customerId: null,
    account: credentials.account,
    sessionTokenHash: null,
  };
  // Customer sign-in turned off (gap G-24): a non-member account is a signed-out caller here.
  if (
    audience === "portal" &&
    credentials.account &&
    !credentials.account.member &&
    (await signInMode(db)) === "disabled"
  )
    caller.account = null;
  if (audience === "portal" && caller.account) {
    const row = await portalCaller(db, caller.account, rules.ensureCustomer);
    if (row?.blockedAt)
      throw new HTTPException(403, { message: "This account is blocked" });
    caller.customerId = row?.customerId ?? null;
    caller.principalId = row?.principalId ?? null;
  }
  if (audience === "widget" && credentials.tokenHash) {
    const row = await widgetCaller(db, credentials.tokenHash);
    if (row?.blockedAt)
      throw new HTTPException(403, { message: "This account is blocked" });
    if (row) {
      caller.principalId = row.principalId;
      caller.customerId = row.customerId;
      caller.sessionTokenHash = credentials.tokenHash;
    }
  }
  const signedIn =
    audience === "portal"
      ? Boolean(caller.account)
      : Boolean(caller.principalId);
  if (rules.signIn && audience !== "public" && !signedIn)
    throw new HTTPException(401, {
      message:
        audience === "portal"
          ? "Sign-in required"
          : "Valid widget session required",
    });
  return caller;
}

export type RequestChallengeHeaders = Readonly<{
  provider: string;
  token: string;
  nonce?: string;
}>;

/**
 * Read-only request metadata for portal, widget, public and signed handlers. Never the raw headers
 * or cookies. Teammate handlers do not get it.
 */
export type RequestMeta = Readonly<{
  /** A request host is a rendering constraint only. Never use it to choose a workspace. */
  anonymousHost?: string | null;
  /** The client IP through the trusted-proxy rules, or null. */
  ip: string | null;
  userAgent: string | null;
  /** ISO 3166-1 alpha-2 from a CDN header, or null. */
  country: string | null;
  /** `DNT: 1` or `Sec-GPC: 1`. */
  doNotTrack: boolean;
  /** Optional anti-spam challenge solution sent via X-Quills-Challenge-* headers. */
  challenge: RequestChallengeHeaders | null;
}>;

/** CDN country headers, first valid value wins. `XX` and `T1` (Tor) mean unknown. */
const COUNTRY_HEADERS = [
  "cf-ipcountry",
  "x-vercel-ip-country",
  "fly-client-ip-country",
  "x-country-code",
];

function anonymousHost(headers: Headers) {
  if (
    headers.has("cookie") ||
    headers.has("authorization") ||
    headers.has("x-api-key")
  )
    return null;
  // Split-host deployments send Origin, same-origin GETs usually only send Host.
  const origin = headers.get("origin");
  const host =
    origin === null
      ? (headers.get("host")?.toLowerCase() ?? null)
      : (/^https:\/\/([a-z0-9.-]+)$/.exec(origin)?.[1] ?? null);
  return host && normalizeDomain(host) === host ? host : null;
}

export function requestMeta(headers: Headers): RequestMeta {
  const country = COUNTRY_HEADERS.map((name) =>
    headers.get(name)?.trim().toUpperCase(),
  ).find(
    (code) => code && /^[A-Z]{2}$/.test(code) && code !== "XX" && code !== "T1",
  );
  const provider = headers.get("x-quills-challenge-provider")?.trim();
  const token = headers.get("x-quills-challenge-token")?.trim();
  const nonce = headers.get("x-quills-challenge-nonce")?.trim();
  return Object.freeze({
    anonymousHost: anonymousHost(headers),
    ip: readClientIp(headers) ?? null,
    userAgent: headers.get("user-agent")?.slice(0, 512) || null,
    country: country ?? null,
    doNotTrack:
      headers.get("dnt")?.trim() === "1" ||
      headers.get("sec-gpc")?.trim() === "1",
    challenge:
      provider && token
        ? Object.freeze({
            provider,
            token,
            ...(nonce ? { nonce } : {}),
          })
        : null,
  });
}

export const callerActor = (caller: QuillsCaller): ChangeActor => ({
  principalId: caller.principalId,
  actorType: caller.principalId ? "customer" : "anonymous",
});

/**
 * Mints a widget session for a customer that a token signed with `secret` identified. Only the
 * SHA-256 hash of the session token is stored. The portal link (issue #129, option C) proves the
 * email by mail, so no HMAC provenance is recorded.
 */
export async function mintWidgetSession(
  db: Database,
  owner: { principalId: PrincipalId; customerId: CustomerId },
  secret: string,
  expiresAt = new Date(Date.now() + WIDGET_SESSION_TTL_MS),
) {
  const token = randomBytes(32).toString("base64url");
  await db.insert(kvStore).values({
    workspaceKey: "_",
    key: sessionKey(hashToken(token)),
    value: { secret: secretFingerprint(secret), ...owner },
    expiresAt,
    principalId: owner.principalId,
  });
  return { token };
}

/** Revokes a single widget bearer session by its validated SHA-256 token hash. */
export async function revokeWidgetSession(db: Database, tokenHash: string) {
  await db
    .delete(kvStore)
    .where(
      and(
        eq(kvStore.workspaceKey, "_"),
        eq(kvStore.key, sessionKey(tokenHash)),
      ),
    );
}

/**
 * Workspace-scoped 2-arg transaction advisory locks for customer identity mutations.
 * Always acquired in canonical order (`sub` before `email`) across identify, widget-link,
 * directory identify, and GDPR erasure to prevent cross-workspace collisions and 40P01 deadlocks.
 */
export async function lockIdentifyKeys(
  db: Database,
  keys: { sub?: string | null; email?: string | null },
) {
  const sub = keys.sub?.trim();
  const email = keys.email?.trim().toLowerCase();
  if (sub) {
    await db.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('quills-identify:sub'), hashtext(current_setting('quills.workspace_id') || ':' || ${sub}))`,
    );
  }
  if (email) {
    await db.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('quills-identify:email'), hashtext(current_setting('quills.workspace_id') || ':' || ${email}))`,
    );
  }
}

/** The longest identify token lifetime, from iat (or from now without one). */
export const IDENTITY_TOKEN_MAX_SECONDS = 3600;
/** How far a host server's clock may run ahead when it sets iat. */
const CLOCK_SKEW_SECONDS = 60;

/**
 * The claims of an HS256 JWT signed with `secret`, or null. The token must carry exp, at most an
 * hour after iat (or after now without iat), and an iat that is not in the future.
 */
export function verifyIdentityToken(token: string, secret: string) {
  const [header, payload, signature, extra] = token.split(".");
  if (!header || !payload || !signature || extra !== undefined) return null;
  try {
    if (JSON.parse(Buffer.from(header, "base64url").toString()).alg !== "HS256")
      return null;
    const expected = createHmac("sha256", secret)
      .update(`${header}.${payload}`)
      .digest();
    const given = Buffer.from(signature, "base64url");
    if (given.length !== expected.length || !timingSafeEqual(given, expected))
      return null;
    const claims: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString(),
    );
    if (!claims || typeof claims !== "object") return null;
    const { exp, nbf, iat } = claims as {
      exp?: unknown;
      nbf?: unknown;
      iat?: unknown;
    };
    const now = Date.now() / 1000;
    // Stricter than the source: a token without exp would never expire.
    if (typeof exp !== "number" || now > exp) return null;
    if (typeof nbf === "number" && now < nbf) return null;
    if (
      iat !== undefined &&
      (typeof iat !== "number" || iat > now + CLOCK_SKEW_SECONDS)
    )
      return null;
    // A short lifetime limits what a leaked token can do.
    if (
      exp - (typeof iat === "number" ? iat : now) >
      IDENTITY_TOKEN_MAX_SECONDS
    )
      return null;
    return claims as Record<string, unknown>;
  } catch {
    return null;
  }
}

export type RateLimitRule = {
  limit: number;
  windowSeconds: number;
  /** Optional per-workspace ceiling across all clients in the same window (#320). */
  workspaceLimit?: number;
  /** Optional per-session/principal ceiling in the same window (#320). */
  sessionLimit?: number;
};

/**
 * Counts one attempt for this client in its own committed transaction, so a failed request
 * still spends budget. 429 over the limit (with `Retry-After`). Supports per-IP, per-session,
 * and per-workspace buckets (#320).
 */
export async function enforceRateLimit(
  c: Context,
  workspace: string,
  name: string,
  rule: RateLimitRule,
  account?: string,
  sessionId?: string,
) {
  const clientIp = readClientIp(c.req.raw.headers) ?? "unknown";
  const buckets: Array<{ key: string; limit: number }> = [
    {
      key: account ? `${name}:account:${account}` : `${name}:${clientIp}`,
      limit: rule.limit,
    },
  ];
  if (sessionId && rule.sessionLimit) {
    buckets.push({
      key: `${name}:session:${sessionId}`,
      limit: rule.sessionLimit,
    });
  }
  if (rule.workspaceLimit) {
    buckets.push({
      key: `${name}:workspace`,
      limit: rule.workspaceLimit,
    });
  }
  const hit = await withQuillsAudience({ workspace }, async (db) => {
    for (const bucket of buckets) {
      const row = await countAudienceAttempt(
        db,
        bucket.key,
        rule.windowSeconds,
      );
      if (row && row.count > bucket.limit) {
        const retryAfter = Math.max(
          1,
          Math.ceil((row.expiresAt.getTime() - Date.now()) / 1000),
        );
        return { exceeded: true as const, retryAfter };
      }
    }
    return { exceeded: false as const, retryAfter: 0 };
  }).catch((error) => {
    if (error instanceof QuillsWorkspaceUnavailable)
      throw new HTTPException(404, { message: "Workspace not found" });
    throw error;
  });
  if (hit.exceeded) {
    c.header("Retry-After", String(hit.retryAfter));
    throw new HTTPException(429, {
      message: "Too many attempts, try again later",
    });
  }
}

export type PortalAccessDecision =
  | {
      granted: true;
      reason: "public" | "team" | "domain" | "segment" | "invite" | "widget";
    }
  | { granted: false; reason: "unauthenticated" | "unauthorized" };

const strings = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];

/**
 * What a portal caller may see: the private-portal gate. Fails closed on a malformed config.
 * A verified address with an accepted invite to this workspace is let in, and so is an account
 * that this workspace's token sign-in created (the host app vouched for that customer). Issue
 * #129 also links profiles by verified email (portal/widget-link.ts).
 */
export async function evaluatePortalAccess(
  db: Database,
  caller: QuillsCaller,
  storedPortalConfig?: string | null,
): Promise<PortalAccessDecision> {
  const portalConfig =
    storedPortalConfig !== undefined
      ? storedPortalConfig
      : (
          await db
            .select({ portalConfig: settings.portalConfig })
            .from(settings)
            .limit(1)
        )[0]?.portalConfig;
  let access: Record<string, unknown> = {};
  try {
    const config: unknown = JSON.parse(portalConfig || "{}");
    const value = (config as { access?: unknown } | null)?.access;
    access = value && typeof value === "object" ? { ...value } : {};
  } catch {
    access = { visibility: "private" };
  }
  if (access.visibility !== "private")
    return { granted: true, reason: "public" };
  const account = caller.account;
  if (!account) return { granted: false, reason: "unauthenticated" };
  if (account.member) return { granted: true, reason: "team" };
  // The host app vouched for this customer, and a teammate turned token sign-in on (gap G-17).
  if (account.tokenCustomerId) return { granted: true, reason: "widget" };
  if (account.emailVerified) {
    const domain = account.email.slice(account.email.lastIndexOf("@") + 1);
    if (strings(access.allowedDomains).includes(domain.toLowerCase()))
      return { granted: true, reason: "domain" };
    const allowed = strings(access.allowedSegmentIds)
      .filter((id): id is SegmentId => isValidTypeId(id, "segment"))
      .slice(0, 100);
    if (caller.principalId && allowed.length) {
      const [member] = await db
        .select({ id: userSegments.segmentId })
        .from(userSegments)
        .innerJoin(segments, eq(segments.id, userSegments.segmentId))
        .where(
          and(
            eq(userSegments.principalId, caller.principalId),
            inArray(userSegments.segmentId, allowed),
            isNull(segments.deletedAt),
          ),
        )
        .limit(1);
      if (member) return { granted: true, reason: "segment" };
    }
    const [invite] = await db
      .select({ id: portalInvites.id })
      .from(portalInvites)
      .where(
        and(
          eq(portalInvites.email, account.email.toLowerCase()),
          eq(portalInvites.status, "accepted"),
        ),
      )
      .limit(1);
    if (invite) return { granted: true, reason: "invite" };
  }
  return { granted: false, reason: "unauthorized" };
}

/** A scoped quota. A successful mutation spends budget in its own transaction. */
export async function countAudienceAttempt(
  db: Database,
  key: string,
  windowSeconds: number,
) {
  const [row] = await db
    .insert(rateBucket)
    .values({
      workspaceKey: "_",
      key: key,
      count: 1,
      windowExpiresAt: sql`now() + make_interval(secs => ${windowSeconds})`,
    })
    .onConflictDoUpdate({
      target: [rateBucket.workspaceId, rateBucket.workspaceKey, rateBucket.key],
      set: {
        count: sql`CASE WHEN ${rateBucket.windowExpiresAt} <= now() THEN 1 ELSE ${rateBucket.count} + 1 END`,
        windowExpiresAt: sql`CASE WHEN ${rateBucket.windowExpiresAt} <= now() THEN excluded.window_expires_at ELSE ${rateBucket.windowExpiresAt} END`,
      },
    })
    .returning({
      count: rateBucket.count,
      expiresAt: rateBucket.windowExpiresAt,
    });
  return row;
}

/** The visitor never acts as a member. Re-check the signed author between scoped transactions. */
export async function confirmWidgetAuthor(
  userId: string,
  { workspaceId }: { workspaceId: string },
) {
  const allowed = await memberQuillsActions(workspaceId, userId);
  if (!allowed.includes("read") || !allowed.includes("update"))
    throw new HTTPException(403, { message: "Invalid widget write" });
  return userId;
}
