import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import db from "../database";
import { userTable } from "../database/schema";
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

export function signSupportWidgetToken(
  user: {
    readonly id: string;
    readonly email: string;
    readonly name?: string | null;
    readonly image?: string | null;
  },
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const header = base64UrlJson({ alg: "HS256", typ: "JWT" });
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
  const unsigned = `${header}.${base64UrlJson(claims)}`;
  const signature = createHmac("sha256", secret)
    .update(unsigned)
    .digest("base64url");
  return `${unsigned}.${signature}`;
}

export async function issueSupportWidgetToken(
  userId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<SupportWidgetTokenPayload> {
  const cfg = resolveSupportWidgetConfig(env);
  const secret = resolveFileSecret("SUPPORT_WIDGET_SECRET")?.trim();
  if (!cfg || !secret) return { enabled: false };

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

  if (!row || !row.email) return { enabled: false };
  return {
    enabled: true,
    workspace: cfg.workspace,
    instanceUrl: cfg.instanceUrl,
    ssoToken: signSupportWidgetToken(row, secret),
  };
}
