import {
  type AdminActionInput,
  recordAdminAction,
} from "../../admin/audit/record-admin-action";
import {
  type AuditProjectionRule,
  QUILLS_ADMIN_AUDIT_RULES,
} from "./admin-audit-projection-rules";

const MAX_IP_LENGTH = 128;
const MAX_USER_AGENT_LENGTH = 512;
const MAX_META_VALUE_LENGTH = 200;

export type QuillsAuditProjectionEvent = {
  eventId: string;
  type: string;
  entityType: string;
  entityId: string;
  actorId?: string | null;
  actorType?: string | null;
  payload?: Record<string, unknown> | null;
  context?: Record<string, unknown> | null;
  occurredAt?: Date | string | null;
};

export type QuillsAuditProjectionActorInfo = {
  userId?: string | null;
  name?: string | null;
  email?: string | null;
};

function readContextString(
  context: Record<string, unknown> | null | undefined,
  keys: readonly string[],
  maxLength: number,
): string | null {
  if (!context || typeof context !== "object") return null;
  for (const key of keys) {
    const raw = context[key];
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (trimmed.length > 0) return trimmed.slice(0, maxLength);
  }
  return null;
}

function readSafePrimitive(value: unknown): string | number | boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed.slice(0, MAX_META_VALUE_LENGTH) : null;
  }
  return null;
}

function parseOccurredAt(
  value: Date | string | null | undefined,
): Date | undefined {
  if (!value) return undefined;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function pickAllowedMetadata(
  workspaceId: string,
  payload: Record<string, unknown> | null | undefined,
  rule: AuditProjectionRule,
): Record<string, unknown> {
  const metadata: Record<string, unknown> = { workspaceId };
  const allowSet = new Set(rule.allowPayload ?? []);
  if (payload && typeof payload === "object" && allowSet.size > 0) {
    for (const [rawKey, rawValue] of Object.entries(payload)) {
      const targetKey = rule.renamePayload?.[rawKey] ?? rawKey;
      if (!allowSet.has(targetKey)) continue;
      const safe = readSafePrimitive(rawValue);
      if (safe !== null) metadata[targetKey] = safe;
    }
  }
  if (rule.defaultKind && metadata.kind === undefined) {
    metadata.kind = rule.defaultKind;
  }
  return metadata;
}

/**
 * Pure mapper from a Quills outbox event to a sanitized `AdminActionInput`.
 * Returns `null` when the event is outside the 7 bridged feedback admin categories.
 */
export function mapQuillsEventToAdminAudit(
  workspaceId: string,
  event: QuillsAuditProjectionEvent,
  actorInfo?: QuillsAuditProjectionActorInfo,
): AdminActionInput | null {
  const rule = QUILLS_ADMIN_AUDIT_RULES[event.type];
  if (!rule) return null;
  if (
    rule.teammateOnly &&
    (event.actorType === "customer" || event.actorType === "anonymous")
  ) {
    return null;
  }

  return {
    actorUserId: actorInfo?.userId ?? null,
    actorName: actorInfo?.name ?? null,
    actorEmail: actorInfo?.email ?? null,
    action: rule.action,
    targetType: rule.targetType ?? event.entityType,
    targetId: event.entityId,
    // Never copy customer emails, IPs, or free-text content into targetLabel.
    targetLabel: null,
    workspaceId,
    sourceEventId: event.eventId,
    metadata: pickAllowedMetadata(workspaceId, event.payload, rule),
    ipAddress: readContextString(
      event.context,
      ["ipAddress", "actorIp"],
      MAX_IP_LENGTH,
    ),
    userAgent: readContextString(
      event.context,
      ["userAgent", "actorUserAgent"],
      MAX_USER_AGENT_LENGTH,
    ),
    createdAt: parseOccurredAt(event.occurredAt),
  };
}

/**
 * Durably project one Quills outbox event into `public.admin_audit_log`.
 * Uses `sourceEventId` (`ON CONFLICT DO NOTHING`) so worker retries are strictly idempotent.
 */
export async function projectQuillsEventToAdminAudit(
  workspaceId: string,
  event: QuillsAuditProjectionEvent,
  actorInfo?: QuillsAuditProjectionActorInfo,
): Promise<boolean> {
  const mapped = mapQuillsEventToAdminAudit(workspaceId, event, actorInfo);
  if (!mapped) return false;
  await recordAdminAction(mapped);
  return true;
}
