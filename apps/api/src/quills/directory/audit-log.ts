import { and, desc, eq, gte, lte, notInArray, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { toUuid } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { auditLog } from "../../database/quills/schema/audit-log";
import { defineQuillsRoute } from "../framework/define-route";

// Metadata, before/after values, IP and user agent are never returned: imported
// rows may hold values that were not allowlisted when they were written.

const eventType = z.string().trim().min(1).max(100);

const listAuditEvents = defineQuillsRoute({
  method: "get",
  path: "/audit-events",
  operationId: "listQuillsAuditEvents",
  summary: "List Albus audit events, newest first",
  description:
    "Lists the workspace's audit events, newest first, with cursor paging. Filters combine. Events leave out their metadata, before and after values, IP address and user agent. Requires the `manage_settings` permission.",
  action: "manage_settings",
  query: z.object({
    eventType: eventType.optional().openapi({
      description:
        "Event type to list, matched exactly. 1 to 100 characters after trimming.",
      example: "company.created",
    }),
    exclude: z
      .string()
      .max(2000)
      .transform((value) => value.split(",").filter(Boolean))
      .pipe(z.array(eventType).max(20))
      .optional()
      .openapi({
        description:
          "Comma-separated event types to leave out, up to 20 (each up to 100 characters, 2,000 characters in all).",
        example: "segment.evaluated,segment.evaluated_all",
      }),
    actorPrincipalId: flexibleToTypeIdSchema("principal").optional().openapi({
      description:
        "Only events made by this principal. Accepts the TypeID or its UUID.",
      example: "principal_01m8rz8c9mfk282gfp8y4nkwnm",
    }),
    from: z.iso.datetime({ offset: true }).max(64).optional().openapi({
      description:
        "Earliest time to include (inclusive), as an ISO 8601 date-time with `Z` or an offset.",
      example: "2026-11-01T00:00:00Z",
    }),
    to: z.iso.datetime({ offset: true }).max(64).optional().openapi({
      description:
        "Latest time to include (inclusive), as an ISO 8601 date-time with `Z` or an offset.",
      example: "2026-11-30T23:59:59Z",
    }),
    before: flexibleToTypeIdSchema("audit").optional().openapi({
      description:
        "Cursor: the `nextCursor` of the previous page. Lists the events older than that event. Accepts the TypeID or its UUID.",
      example: "audit_01m8rz8c9mfk282ggtxr4mwk7c",
    }),
    limit: z.coerce.number().int().min(1).max(100).default(50).openapi({
      description:
        "Maximum number of events to return, from 1 to 100. Defaults to 50.",
      example: 50,
    }),
  }),
  response: z.object({
    events: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Audit event ID (TypeID).",
            example: "audit_01m8rz8c9mfk282ggtxr4mwk7c",
          }),
          occurredAt: responseTimestamp.openapi({
            description: "Time the event happened, in ISO 8601 UTC.",
            example: "2026-11-18T10:42:00.000Z",
          }),
          eventType: z.string().openapi({
            description: "Dotted event type.",
            example: "company.created",
          }),
          eventOutcome: z.string().openapi({
            description: "Whether the action worked. `success` or `failure`.",
            example: "success",
          }),
          actorPrincipalId: z.string().nullable().openapi({
            description:
              "Principal ID of who acted. Null for system actions or when unknown.",
            example: "principal_01m8rz8c9mfk282gfp8y4nkwnm",
          }),
          actorType: z.string().nullable().openapi({
            description:
              "Principal type of the actor when the event was written, such as `user`, `service`, `system` or `api_key`. Null when unknown.",
            example: "user",
          }),
          targetType: z.string().nullable().openapi({
            description:
              "Kind of record acted on, such as `company` or `settings`. Null when the event has no target.",
            example: "company",
          }),
          targetId: z.string().nullable().openapi({
            description:
              "ID of the record acted on. Null when the event has no target.",
            example: "company_01m8rz8c9kfk282gerr2zmvjm7",
          }),
          channel: z.string().nullable().openapi({
            description:
              "What carried the change: `ui`, `api`, `mcp`, `assistant`, `workflow` or `system`. Null on older rows and on paths that don't record it.",
            example: "api",
          }),
        }),
      )
      .openapi({ description: "Audit events on this page, newest first." }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Value to send as `before` for the next page. Null on the last page.",
      example: "audit_01m8rz8c9mfk282ggtxr4mwk7c",
    }),
  }),
  responseDescription: "One page of audit events",
  errors: { 404: "No audit event with the `before` ID in the workspace" },
  handler: async ({ db, query }) => {
    if (query.before) {
      const [row] = await db
        .select({ id: auditLog.id })
        .from(auditLog)
        .where(eq(auditLog.id, query.before))
        .limit(1);
      if (!row) throw new HTTPException(404, { message: "Cursor not found" });
    }
    const rows = await db
      .select({
        id: auditLog.id,
        occurredAt: auditLog.occurredAt,
        eventType: auditLog.eventType,
        eventOutcome: auditLog.eventOutcome,
        actorPrincipalId: auditLog.actorPrincipalId,
        actorType: auditLog.actorType,
        targetType: auditLog.targetType,
        targetId: auditLog.targetId,
        channel: auditLog.channel,
      })
      .from(auditLog)
      .where(
        and(
          query.eventType ? eq(auditLog.eventType, query.eventType) : undefined,
          query.exclude?.length
            ? notInArray(auditLog.eventType, query.exclude)
            : undefined,
          query.actorPrincipalId
            ? eq(auditLog.actorPrincipalId, query.actorPrincipalId)
            : undefined,
          query.from
            ? gte(auditLog.occurredAt, new Date(query.from))
            : undefined,
          query.to ? lte(auditLog.occurredAt, new Date(query.to)) : undefined,
          // Compared in SQL: a JavaScript Date would drop the microseconds.
          query.before
            ? sql`(${auditLog.occurredAt}, ${auditLog.id}) < (select c.occurred_at, c.id from ${auditLog} c where c.id = ${toUuid(query.before)}::uuid)`
            : undefined,
        ),
      )
      .orderBy(desc(auditLog.occurredAt), desc(auditLog.id))
      .limit(query.limit + 1);
    return {
      events: rows.slice(0, query.limit),
      nextCursor: rows.length > query.limit ? rows[query.limit - 1]!.id : null,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...listAuditEvents,
);
