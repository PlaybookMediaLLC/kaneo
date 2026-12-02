import { sql } from "drizzle-orm";
import db, { schema } from "../../database";
import type { DbOrTx } from "../../project-access/db-or-tx";
import { enqueueAuditWebhooks } from "../webhooks/enqueue-audit-webhooks";
import { sanitizeAuditMetadata } from "./sanitize-audit-metadata";

const MAX_USER_AGENT_LENGTH = 512;

export type AdminActionInput = {
  actorUserId: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  /** Dotted `<area>.<verb>` name, for example `user.deleted`. */
  action: string;
  targetType: string;
  targetId?: string | null;
  targetLabel?: string | null;
  workspaceId?: string | null;
  /** Durable outbox event id for strictly idempotent projection. */
  sourceEventId?: string | null;
  /** Never put secrets, tokens, reset links, or key values here. */
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt?: Date;
};

export type RecordAdminActionInput = AdminActionInput;

function actorSnapshot(
  actorId: string | null,
  column: "name" | "email",
  fallback: string | null | undefined,
) {
  if (!actorId) return fallback ?? null;
  const lookup = sql`(SELECT ${sql.identifier(column)} FROM "user" WHERE "id" = ${actorId})`;
  return fallback ? sql`COALESCE(${lookup}, ${fallback})` : lookup;
}

function resolveWorkspaceId(input: AdminActionInput): string | null {
  if (input.workspaceId !== undefined) return input.workspaceId;
  return input.targetType === "workspace" ? (input.targetId ?? null) : null;
}

function buildAuditRowValues(input: AdminActionInput) {
  const actorId = input.actorUserId;
  const metadata = input.metadata
    ? (sanitizeAuditMetadata(input.metadata) as Record<string, unknown>)
    : null;
  return {
    // Resolved in the insert so a concurrently deleted actor yields NULL
    // instead of a foreign key error.
    actorUserId: actorId
      ? sql`(SELECT "id" FROM "user" WHERE "id" = ${actorId})`
      : null,
    actorName: actorSnapshot(actorId, "name", input.actorName),
    actorEmail: actorSnapshot(actorId, "email", input.actorEmail),
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId ?? null,
    targetLabel: input.targetLabel ?? null,
    workspaceId: resolveWorkspaceId(input),
    sourceEventId: input.sourceEventId ?? null,
    metadata,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent?.slice(0, MAX_USER_AGENT_LENGTH) ?? null,
    ...(input.createdAt ? { createdAt: input.createdAt } : {}),
  };
}

async function queueWebhooksAfterInsert(
  database: DbOrTx,
  entryId: string,
): Promise<void> {
  if (database !== db) {
    await enqueueAuditWebhooks(database, entryId);
    return;
  }
  // The action already committed (for example better-auth's after hook).
  // Queue failure must not erase its audit entry or fail its response.
  try {
    await enqueueAuditWebhooks(database, entryId);
  } catch {
    console.error("Admin audit webhook delivery could not be queued");
  }
}

/**
 * Append an entry to the admin audit log. Pass the transaction when the action
 * has one so the entry commits (or rolls back) with it.
 */
export async function recordAdminAction(
  input: AdminActionInput,
  database: DbOrTx = db,
): Promise<void> {
  const insertQuery = database
    .insert(schema.adminAuditLogTable)
    .values(buildAuditRowValues(input));

  const [entry] = await (
    input.sourceEventId
      ? insertQuery.onConflictDoNothing({
          target: schema.adminAuditLogTable.sourceEventId,
          where: sql`${schema.adminAuditLogTable.sourceEventId} is not null`,
        })
      : insertQuery
  ).returning({ id: schema.adminAuditLogTable.id });

  if (!entry) return;
  await queueWebhooksAfterInsert(database, entry.id);
}

export default recordAdminAction;
