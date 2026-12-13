import { createHmac } from "node:crypto";
import { trace } from "@opentelemetry/api";
import { and, eq } from "drizzle-orm";
import db from "../database";
import {
  userTable,
  workspaceTable,
  workspaceUserTable,
} from "../database/schema";
import { resolveFileSecret } from "../utils/file-secret";

const WORKSPACE_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const TOKEN_TTL_SECONDS = 900;

export type SupportWidgetPublicConfig = {
  readonly workspace: string;
  readonly instanceUrl: string;
};

export type SupportWidgetTokenPayload =
  | { readonly enabled: false }
  | {
      readonly enabled: true;
      readonly workspace: string;
      readonly instanceUrl: string;
      readonly ssoToken: string;
    };

export type SupportWidgetIdentityInput = {
  readonly id: string;
  readonly email: string;
  readonly name?: string | null;
  readonly image?: string | null;
  readonly workspace?: {
    readonly id: string;
    readonly name: string;
    readonly role?: string | null;
  } | null;
};

function normalizeInstanceUrl(raw: string | undefined): string {
  const trimmed = raw?.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return parsed.origin;
  } catch {
    return "";
  }
}

export function resolveSupportWidgetConfig(
  env: NodeJS.ProcessEnv = process.env,
): SupportWidgetPublicConfig | null {
  const workspace = env.SUPPORT_WIDGET_WORKSPACE?.trim();
  if (!workspace || !WORKSPACE_RE.test(workspace)) return null;
  const instanceUrl =
    normalizeInstanceUrl(env.SUPPORT_WIDGET_INSTANCE_URL) ||
    normalizeInstanceUrl(env.KANEO_CLIENT_URL);
  return { workspace, instanceUrl };
}

function base64UrlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function buildSupportWidgetClaims(
  user: SupportWidgetIdentityInput,
  nowSeconds: number,
): Record<string, unknown> {
  const claims: Record<string, unknown> = {
    sub: user.id,
    email: user.email,
    iat: nowSeconds,
    exp: nowSeconds + TOKEN_TTL_SECONDS,
  };
  const trimmedName = user.name?.trim();
  if (trimmedName) claims.name = trimmedName;
  const trimmedAvatar = user.image?.trim();
  if (trimmedAvatar && /^https?:\/\//i.test(trimmedAvatar)) {
    claims.avatarURL = trimmedAvatar;
  }
  const wsName = user.workspace?.name?.trim();
  if (user.workspace?.id && wsName) {
    claims.companies = [{ id: user.workspace.id, name: wsName }];
  }
  const traits: Record<string, string> = { surface: "app" };
  const role = user.workspace?.role?.trim();
  if (role) traits.role = role;
  claims.traits = traits;
  return claims;
}

export function signSupportWidgetToken(
  user: SupportWidgetIdentityInput,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const header = base64UrlJson({ alg: "HS256", typ: "JWT" });
  const claims = buildSupportWidgetClaims(user, nowSeconds);
  const unsigned = `${header}.${base64UrlJson(claims)}`;
  const signature = createHmac("sha256", secret)
    .update(unsigned)
    .digest("base64url");
  return `${unsigned}.${signature}`;
}

async function resolveUserWorkspaceContext(
  userId: string,
  activeWorkspaceId: string | null | undefined,
): Promise<{ id: string; name: string; role: string } | null> {
  const predicate = activeWorkspaceId
    ? and(
        eq(workspaceUserTable.userId, userId),
        eq(workspaceUserTable.workspaceId, activeWorkspaceId),
      )
    : eq(workspaceUserTable.userId, userId);

  const [match] = await db
    .select({
      id: workspaceTable.id,
      name: workspaceTable.name,
      role: workspaceUserTable.role,
    })
    .from(workspaceUserTable)
    .innerJoin(
      workspaceTable,
      eq(workspaceTable.id, workspaceUserTable.workspaceId),
    )
    .where(predicate)
    .limit(1);

  if (match) return match;
  if (!activeWorkspaceId) return null;
  return resolveUserWorkspaceContext(userId, null);
}

export async function issueSupportWidgetToken(
  userId: string,
  activeWorkspaceId?: string | null,
  env: NodeJS.ProcessEnv = process.env,
): Promise<SupportWidgetTokenPayload> {
  const span = trace.getActiveSpan();
  const cfg = resolveSupportWidgetConfig(env);
  const secret = resolveFileSecret("SUPPORT_WIDGET_SECRET")?.trim();
  if (!cfg || !secret) {
    span?.setAttribute("albus.support_widget.enabled", false);
    return { enabled: false };
  }

  const [row] = await db
    .select({
      id: userTable.id,
      email: userTable.email,
      name: userTable.name,
      image: userTable.image,
    })
    .from(userTable)
    .where(eq(userTable.id, userId))
    .limit(1);

  if (!row || !row.email) {
    span?.setAttribute("albus.support_widget.enabled", false);
    return { enabled: false };
  }

  const workspace = await resolveUserWorkspaceContext(
    userId,
    activeWorkspaceId,
  );
  span?.setAttributes({
    "albus.support_widget.enabled": true,
    "albus.support_widget.workspace": cfg.workspace,
    "albus.support_widget.has_company": Boolean(workspace),
  });

  return {
    enabled: true,
    workspace: cfg.workspace,
    instanceUrl: cfg.instanceUrl,
    ssoToken: signSupportWidgetToken({ ...row, workspace }, secret),
  };
}
