// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import type { WorkItemLinkId } from "@kaneo/ids";
import { and, desc, eq, lt, or } from "drizzle-orm";
import {
  SYNC_LEDGER_DIRECTIONS,
  SYNC_LEDGER_STATUSES,
  syncLedger,
  type SyncLedgerDetails,
  type SyncLedgerDirection,
  type SyncLedgerStatus,
} from "../../database/quills/schema/sync-ledger";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { defineQuillsRoute, type Database } from "../framework/define-route";

export interface SyncHopInput {
  hopKey: string;
  eventId: string;
  linkId?: WorkItemLinkId | null;
  entityType: string;
  entityId: string;
  entityVersion: string;
  origin: string;
  providerRef?: string | null;
  direction: SyncLedgerDirection;
  status?: SyncLedgerStatus;
  details?: SyncLedgerDetails;
}

/**
 * Inserts a batch of sync-ledger hops with `ON CONFLICT DO NOTHING` and returns the set
 * of newly claimed `hopKey`s. Callers use the returned set to skip already-applied hops.
 */
export async function recordSyncHops(
  db: Database,
  hops: readonly SyncHopInput[],
): Promise<Set<string>> {
  if (!hops.length) return new Set();
  const rows = await db
    .insert(syncLedger)
    .values(
      hops.map((hop) => ({
        hopKey: hop.hopKey,
        eventId: hop.eventId,
        linkId: hop.linkId ?? null,
        entityType: hop.entityType,
        entityId: hop.entityId,
        entityVersion: hop.entityVersion,
        origin: hop.origin,
        providerRef: hop.providerRef ?? null,
        direction: hop.direction,
        status: hop.status ?? "applied",
        details: hop.details ?? {},
      })),
    )
    .onConflictDoNothing()
    .returning({ hopKey: syncLedger.hopKey });
  return new Set(rows.map((r) => r.hopKey));
}

export async function recordSyncHop(
  db: Database,
  hop: SyncHopInput,
): Promise<boolean> {
  const claimed = await recordSyncHops(db, [hop]);
  return claimed.has(hop.hopKey);
}

const ECHO_WINDOW_MS = 60_000;

/**
 * Returns true if an incoming event matches our own recent applied outbound write for
 * either the canonical `providerRef` (correlating dual Kaneo + Quills integrations) or
 * the `(entityType, entityId)` pair within a bounded echo window.
 */
function echoScopeSql(
  entityType: string,
  entityId: string,
  providerRef?: string | null,
) {
  const byEntity = and(
    eq(syncLedger.entityType, entityType),
    eq(syncLedger.entityId, entityId),
  );
  return providerRef
    ? or(eq(syncLedger.providerRef, providerRef), byEntity)
    : byEntity;
}

export async function isEchoOfLastWrite(
  db: Database,
  input: {
    entityType: string;
    entityId: string;
    incomingOrigin: string;
    incomingVersion?: string | null;
    providerRef?: string | null;
  },
): Promise<boolean> {
  const scope = echoScopeSql(
    input.entityType,
    input.entityId,
    input.providerRef,
  );
  const [latest] = await db
    .select({
      origin: syncLedger.origin,
      entityVersion: syncLedger.entityVersion,
      providerRef: syncLedger.providerRef,
      direction: syncLedger.direction,
      createdAt: syncLedger.createdAt,
    })
    .from(syncLedger)
    .where(
      and(
        scope,
        eq(syncLedger.direction, "outbound"),
        eq(syncLedger.status, "applied"),
      ),
    )
    .orderBy(desc(syncLedger.createdAt))
    .limit(1);

  function sameVersion(a: string, b: string): boolean {
    if (a === b) return true;
    const msA = Date.parse(a);
    const msB = Date.parse(b);
    return Number.isFinite(msA) && Number.isFinite(msB) && msA === msB;
  }

  if (!latest || Date.now() - latest.createdAt.getTime() > ECHO_WINDOW_MS) {
    return false;
  }
  if (latest.origin === input.incomingOrigin) {
    return (
      !input.incomingVersion ||
      sameVersion(latest.entityVersion, input.incomingVersion)
    );
  }
  return Boolean(
    input.providerRef &&
    latest.providerRef === input.providerRef &&
    input.incomingVersion &&
    sameVersion(latest.entityVersion, input.incomingVersion),
  );
}

const syncLedgerDetailsSchema = z.object({
  reason: z.string().optional(),
  fromStatus: z.string().optional(),
  toStatus: z.string().optional(),
  columnId: z.string().optional(),
  source: z.string().optional(),
});

const syncLedgerEntrySchema = z.object({
  hopKey: z.string(),
  eventId: z.string(),
  linkId: z.string().nullable(),
  entityType: z.string(),
  entityId: z.string(),
  entityVersion: z.string(),
  origin: z.string(),
  providerRef: z.string().nullable(),
  direction: z.enum(SYNC_LEDGER_DIRECTIONS),
  status: z.enum(SYNC_LEDGER_STATUSES),
  details: syncLedgerDetailsSchema,
  createdAt: z.string(),
});

const listSyncLedger = defineQuillsRoute({
  method: "get",
  path: "/sync-ledger",
  operationId: "listQuillsSyncLedger",
  summary: "List recent work-item sync ledger hops (#297)",
  action: "manage_settings",
  query: z.object({
    entityType: z.string().min(1).max(64).optional(),
    entityId: z.string().min(1).max(200).optional(),
    origin: z.string().min(1).max(200).optional(),
    status: z.enum(SYNC_LEDGER_STATUSES).optional(),
    before: z.iso.datetime().max(64).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }),
  response: z.object({
    items: z.array(syncLedgerEntrySchema),
    nextBefore: z.string().nullable(),
  }),
  responseDescription: "Paginated sync ledger entries",
  errors: { 403: "Insufficient permission" },
  handler: async ({ db, query }) => {
    const filters = [
      query.entityType
        ? eq(syncLedger.entityType, query.entityType)
        : undefined,
      query.entityId ? eq(syncLedger.entityId, query.entityId) : undefined,
      query.origin ? eq(syncLedger.origin, query.origin) : undefined,
      query.status ? eq(syncLedger.status, query.status) : undefined,
      query.before
        ? lt(syncLedger.createdAt, new Date(query.before))
        : undefined,
    ].filter(Boolean);

    const rows = await db
      .select()
      .from(syncLedger)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(syncLedger.createdAt))
      .limit(query.limit + 1);

    const page = rows.slice(0, query.limit);
    const hasMore = rows.length > query.limit;
    return {
      items: page.map((row) => ({
        hopKey: row.hopKey,
        eventId: row.eventId,
        linkId: row.linkId ?? null,
        entityType: row.entityType,
        entityId: row.entityId,
        entityVersion: row.entityVersion,
        origin: row.origin,
        providerRef: row.providerRef ?? null,
        direction: row.direction,
        status: row.status,
        details: row.details ?? {},
        createdAt: row.createdAt.toISOString(),
      })),
      nextBefore:
        hasMore && page.length > 0
          ? page.at(-1)!.createdAt.toISOString()
          : null,
    };
  },
});

export const syncLedgerRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>().openapi(...listSyncLedger);
