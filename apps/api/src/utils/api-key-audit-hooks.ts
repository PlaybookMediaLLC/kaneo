import { getSessionFromCtx, isAPIError } from "better-auth/api";
import { and, eq } from "drizzle-orm";
import { recordAdminAction } from "../admin/audit/record-admin-action";
import db, { schema } from "../database";
import { readClientIp } from "./client-ip";

type AuthCtx = Parameters<typeof getSessionFromCtx>[0] & {
  path?: string;
  body?: Record<string, unknown>;
  context: { returned?: unknown };
};

const pendingDeletedKeys = new WeakMap<
  object,
  { keyId: string; name: string | null; start: string | null }
>();

/** Capture API key metadata before Better Auth deletes the row (#126). */
export async function captureApiKeyDeleteBefore(ctx: AuthCtx): Promise<void> {
  if (ctx.path !== "/api-key/delete") return;
  const keyId = typeof ctx.body?.keyId === "string" ? ctx.body.keyId : null;
  if (!keyId) return;
  const session = await getSessionFromCtx(ctx, { disableRefresh: true }).catch(
    () => null,
  );
  if (!session?.user?.id) return;
  const [row] = await db
    .select({
      id: schema.apikeyTable.id,
      name: schema.apikeyTable.name,
      start: schema.apikeyTable.start,
    })
    .from(schema.apikeyTable)
    .where(
      and(
        eq(schema.apikeyTable.id, keyId),
        eq(schema.apikeyTable.referenceId, session.user.id),
      ),
    )
    .limit(1);
  if (row) {
    pendingDeletedKeys.set(ctx.context, {
      keyId: row.id,
      name: row.name ?? null,
      start: row.start ?? null,
    });
  }
}

function buildCreatedApiKeyPayload(
  returned: Record<string, unknown>,
  workspaceId: string | null,
) {
  if (typeof returned.id !== "string") return null;
  const start = typeof returned.start === "string" ? returned.start : undefined;
  return {
    action: "api_key.created" as const,
    targetId: returned.id,
    targetLabel:
      typeof returned.name === "string" ? returned.name : returned.id,
    metadata: {
      keyId: returned.id,
      ...(start ? { start } : {}),
      ...(workspaceId ? { workspaceId } : {}),
    },
  };
}

function buildDeletedApiKeyPayload(
  ctx: AuthCtx,
  captured:
    | { keyId: string; name: string | null; start: string | null }
    | undefined,
  workspaceId: string | null,
) {
  const keyId =
    captured?.keyId ??
    (typeof ctx.body?.keyId === "string" ? ctx.body.keyId : null);
  if (!keyId) return null;
  return {
    action: "api_key.revoked" as const,
    targetId: keyId,
    targetLabel: captured?.name ?? keyId,
    metadata: {
      keyId,
      ...(captured?.start ? { start: captured.start } : {}),
      ...(workspaceId ? { workspaceId } : {}),
    },
  };
}

function buildApiKeyAuditPayload(
  ctx: AuthCtx,
  returned: Record<string, unknown>,
  captured:
    | { keyId: string; name: string | null; start: string | null }
    | undefined,
  workspaceId: string | null,
) {
  if (ctx.path === "/api-key/create") {
    return buildCreatedApiKeyPayload(returned, workspaceId);
  }
  if (ctx.path === "/api-key/delete") {
    return buildDeletedApiKeyPayload(ctx, captured, workspaceId);
  }
  return null;
}

/** Record safe, secret-free audit log entries after Better Auth /api-key/create & /api-key/delete (#126). */
export async function recordApiKeyAuditAfter(ctx: AuthCtx): Promise<void> {
  if (ctx.path !== "/api-key/create" && ctx.path !== "/api-key/delete") return;
  const captured = pendingDeletedKeys.get(ctx.context);
  pendingDeletedKeys.delete(ctx.context);
  if (isAPIError(ctx.context.returned)) return;
  const returned = ctx.context.returned as Record<string, unknown> | undefined;
  if (!returned || returned instanceof Response) return;

  const session = await getSessionFromCtx(ctx, { disableRefresh: true }).catch(
    () => null,
  );
  if (!session?.user?.id) return;
  const workspaceId =
    typeof session.session?.activeOrganizationId === "string"
      ? session.session.activeOrganizationId
      : null;
  const payload = buildApiKeyAuditPayload(ctx, returned, captured, workspaceId);
  if (!payload) return;

  await recordAdminAction({
    actorUserId: session.user.id,
    actorName: session.user.name,
    actorEmail: session.user.email,
    workspaceId,
    targetType: "api_key",
    ipAddress: readClientIp(new Headers(ctx.headers)),
    userAgent: ctx.headers?.get("user-agent") ?? null,
    ...payload,
  }).catch(() => undefined);
}
