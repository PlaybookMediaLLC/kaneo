import {
  and,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { StatusComponentId, StatusIncidentTemplateId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../../openapi";
import {
  statusComponents,
  statusIncidentComponents,
  statusIncidents,
  statusIncidentTemplates,
  statusIncidentUpdates,
  statusSubscriptions,
} from "../../../database/quills/schema/status";
import { defineQuillsRoute } from "../../framework/define-route";
import { someField } from "../../feedback/schemas";
import {
  TERMINAL,
  assertStatusOfKind,
  bad,
  componentStatus,
  conflict,
  deriveImpact,
  holdsComponents,
  impact,
  incident,
  incidentById,
  incidentDetails,
  incidentParams,
  kind,
  lifecycle,
  linkedComponentIds,
  liveComponentIds,
  lockIncident,
  notFound,
  reconcileComponents,
  type Db,
} from "./shared";
import { startMaintenanceWindow } from "./maintenance";

const date = z.iso.datetime({ offset: true }).max(64);
const toDate = (value: string | null | undefined) =>
  value === undefined ? undefined : value === null ? null : new Date(value);
const affected = z
  .array(
    z.object({
      componentId: flexibleToTypeIdSchema("status_component").openapi({
        description: "Affected component ID, as a TypeID or a UUID",
        example: "status_component_11jd3kfbf5kznwj47tan9zt24m",
      }),
      componentStatus: componentStatus.openapi({
        description:
          "Status to hold the component at while the incident is open, or while the maintenance window is `in_progress` or `verifying`. A component held by several items takes the most severe status.",
      }),
    }),
  )
  .min(1)
  .max(50)
  .refine(
    (list) => new Set(list.map((c) => c.componentId)).size === list.length,
    "Each component can appear only once",
  )
  .openapi({
    description:
      "Affected components with the status each one takes, 1 to 50 entries. Each component can appear only once.",
  });
const body = z.string().trim().min(1).max(10000).openapi({
  description:
    "Timeline update text shown on the status page, 1 to 10,000 characters after trimming",
  example: "We identified a faulty deploy and are rolling it back.",
});

/** A window must end after it starts. */
function assertWindow(
  start: Date | null | undefined,
  end: Date | null | undefined,
) {
  if (start && end && end <= start)
    throw bad("The scheduled end must be after the scheduled start");
}

/** Every sent component belongs to this workspace (deleted ones included); 404 otherwise. */
async function requireComponents(db: Db, ids: StatusComponentId[]) {
  const found = await db
    .select({ id: statusComponents.id })
    .from(statusComponents)
    .where(inArray(statusComponents.id, ids));
  if (found.length !== new Set(ids).size) throw notFound("Component");
}

async function requireTemplate(
  db: Db,
  id: StatusIncidentTemplateId | undefined,
) {
  if (!id) return;
  const [row] = await db
    .select({ id: statusIncidentTemplates.id })
    .from(statusIncidentTemplates)
    .where(eq(statusIncidentTemplates.id, id))
    .for("key share");
  if (!row) throw notFound("Template");
}

/** Active subscribers who hear about these components: the current pool, not a stored recipient count. */
async function subscriberCount(db: Db, componentIds: string[]) {
  const overlap = componentIds.length
    ? sql`(${statusSubscriptions.scope} = 'components' and ${statusSubscriptions.componentIds} ?| array[${sql.join(
        componentIds.map((id) => sql`${id}`),
        sql`, `,
      )}]::text[])`
    : sql`false`;
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(statusSubscriptions)
    .where(
      and(
        isNull(statusSubscriptions.unsubscribedAt),
        or(eq(statusSubscriptions.scope, "page"), overlap),
      ),
    );
  return row?.n ?? 0;
}

const listIncidents = defineQuillsRoute({
  method: "get",
  path: "/status/incidents",
  operationId: "listQuillsStatusIncidents",
  summary: "List incidents and maintenance windows",
  description:
    "Lists incidents and maintenance windows with their affected components and full timelines, newest created first. Deleted items are left out. `search` matches the title or any update body, ignoring case. Teammates also see components behind segment gates. Uses cursor pagination: pass `nextCursor` as `cursor` for the next page. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    kind: kind.optional().openapi({
      description:
        "Only items of this type: `incident` or `maintenance`. Absent: both.",
    }),
    state: z.enum(["active", "resolved", "all"]).default("all").openapi({
      description:
        "Filter by state. `active`: not yet resolved or completed (scheduled windows included). `resolved`: resolved incidents and completed windows. `all`: both.",
    }),
    search: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "Text to find in the title or in any timeline update body, case-insensitive",
      example: "database",
    }),
    cursor: flexibleToTypeIdSchema("status_incident").optional().openapi({
      description:
        "The previous page's `nextCursor`: returns the items that follow it in newest-first order. Absent: the first page.",
      example: "status_incident_11jd39s346q3d25vt4f5v37e3s",
    }),
    limit: z.coerce.number().int().min(1).max(100).default(20).openapi({
      description: "Maximum number of items to return, 1 to 100",
      example: 20,
    }),
  }),
  response: z.object({
    incidents: z.array(incident).openapi({
      description: "The page of incidents and maintenance windows",
    }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Cursor for the next page: the ID of the last item on this page. Null on the last page.",
      example: "status_incident_11jd39s346q3d25vt4f5v37e3s",
    }),
    hasMore: z.boolean().openapi({
      description: "Whether more items follow this page",
    }),
  }),
  responseDescription: "One page of incidents",
  handler: async ({ db, query }) => {
    const conditions: (SQL | undefined)[] = [
      isNull(statusIncidents.deletedAt),
      query.kind ? eq(statusIncidents.kind, query.kind) : undefined,
      query.state === "active" ? isNull(statusIncidents.resolvedAt) : undefined,
      query.state === "resolved"
        ? isNotNull(statusIncidents.resolvedAt)
        : undefined,
    ];
    if (query.search) {
      const pattern = `%${query.search}%`;
      conditions.push(
        or(
          ilike(statusIncidents.title, pattern),
          sql`exists (select 1 from ${statusIncidentUpdates} where ${statusIncidentUpdates.incidentId} = ${statusIncidents.id} and ${statusIncidentUpdates.body} ilike ${pattern})`,
        ),
      );
    }
    if (query.cursor) {
      // Compared in SQL: a JS Date drops the stored microseconds and would repeat or skip rows.
      const anchor = db
        .select({ createdAt: statusIncidents.createdAt })
        .from(statusIncidents)
        .where(eq(statusIncidents.id, query.cursor));
      conditions.push(
        or(
          lt(statusIncidents.createdAt, anchor),
          and(
            eq(statusIncidents.createdAt, anchor),
            lt(statusIncidents.id, query.cursor),
          ),
        ),
      );
    }
    const rows = await db
      .select({ id: statusIncidents.id })
      .from(statusIncidents)
      .where(and(...conditions))
      .orderBy(desc(statusIncidents.createdAt), desc(statusIncidents.id))
      .limit(query.limit + 1);
    const page = rows.slice(0, query.limit).map((row) => row.id);
    const hasMore = rows.length > query.limit;
    return {
      incidents: await incidentDetails(db, page),
      nextCursor: hasMore ? page[page.length - 1]! : null,
      hasMore,
    };
  },
});

const getIncident = defineQuillsRoute({
  method: "get",
  path: "/status/incidents/{incidentId}",
  operationId: "getQuillsStatusIncident",
  summary: "Get an incident or maintenance window",
  description:
    "Returns one incident or maintenance window with its affected components, full timeline and an estimate of the subscribers it notified. Requires the `quills:read` permission.",
  action: "read",
  params: incidentParams,
  response: incident.extend({
    notifiedSubscriberCount: z.number().nullable().openapi({
      description:
        "About how many subscribers the publish reached: the current count of active subscribers to the whole page or to one of its components, not a stored delivery count. Null when the item does not notify subscribers, was backfilled or was never published.",
      example: 128,
    }),
  }),
  responseDescription: "The incident with its timeline",
  errors: { 404: "Incident not found or deleted" },
  handler: async ({ db, params }) => {
    const found = await incidentById(db, params.incidentId);
    return {
      ...found,
      notifiedSubscriberCount:
        found.notifySubscribers && found.notifiedAt && !found.backfilled
          ? await subscriberCount(
              db,
              found.affectedComponents.map((c) => c.componentId),
            )
          : null,
    };
  },
});

const createIncident = defineQuillsRoute({
  method: "post",
  path: "/status/incidents",
  operationId: "createQuillsStatusIncident",
  summary: "Publish an incident, schedule maintenance or log a past incident",
  description:
    "Creates an incident or maintenance window with its first timeline update, or logs a past incident with `backfill`. A new item is public at once. A live item records a `status.incident_published` event; when `notifySubscribers` is true, subscribers get an email for a published incident, and for a maintenance window only when it is published already running (`in_progress` or `verifying`). A backfill records `status.incident_created` and notifies nobody. When the starting status holds components (an open incident or a running window), the affected components take the sent statuses and the uptime history records the change. A scheduled sweep starts and completes maintenance windows at their planned times when `autoStart` and `autoComplete` are on. Returns 400 when the status does not belong to `kind`, the planned end is not after the planned start, or a backfill does not use the terminal status or ends before it starts. Requires the `quills:create` permission.",
  action: "create",
  body: z.object({
    kind,
    title: z.string().trim().min(1).max(200).openapi({
      description:
        "Title shown on the status page, 1 to 200 characters after trimming",
      example: "Elevated error rates on the API",
    }),
    status: lifecycle.openapi({
      description:
        "Starting lifecycle status; it must belong to `kind`. Incidents: `investigating`, `identified`, `monitoring` or `resolved`. Maintenance windows: `scheduled`, `in_progress`, `verifying` or `completed`. A terminal status (`resolved`, `completed`) creates the item already closed.",
    }),
    impact: impact.optional().openapi({
      description:
        "Incident impact, used only with `impactOverride: true`, where absence means `none`. Without an override the impact derives from the component statuses. Ignored for maintenance windows, which always get `maintenance`.",
    }),
    impactOverride: z.boolean().optional().openapi({
      description:
        "Incidents: true to keep `impact` as sent instead of deriving it from the component statuses. Default false. Ignored for maintenance windows.",
    }),
    affectedComponents: affected,
    body,
    scheduledStartAt: date.nullable().optional().openapi({
      description:
        "Planned start of a maintenance window, as ISO 8601 with a UTC offset. For a window created `scheduled` it is also the `startedAt` until the window runs. Null or absent: no planned start.",
      example: "2026-11-20T02:00:00Z",
    }),
    scheduledEndAt: date.nullable().optional().openapi({
      description:
        "Planned end of a maintenance window, as ISO 8601 with a UTC offset. Must be after `scheduledStartAt`. Null or absent: no planned end.",
      example: "2026-11-20T04:00:00Z",
    }),
    autoStart: z.boolean().optional().openapi({
      description:
        "Maintenance windows: start the window automatically at `scheduledStartAt`. Default true.",
    }),
    autoComplete: z.boolean().optional().openapi({
      description:
        "Maintenance windows: complete the window automatically at `scheduledEndAt` and restore its components. Default true.",
    }),
    backfill: z
      .object({
        startedAt: date.openapi({
          description:
            "When the past item started, as ISO 8601 with a UTC offset",
          example: "2026-11-02T09:15:00Z",
        }),
        resolvedAt: date.openapi({
          description:
            "When the past item ended, as ISO 8601 with a UTC offset. Must be after `startedAt`. The first update is dated at this time.",
          example: "2026-11-02T10:40:00Z",
        }),
      })
      .optional()
      .openapi({
        description:
          "Logs a past item instead of publishing a live one. It needs the terminal status (`resolved` or `completed`), never notifies subscribers, leaves component statuses unchanged and cannot be reopened. Absent: a live item.",
      }),
    notifySubscribers: z.boolean().optional().openapi({
      description:
        "Whether the item emails status page subscribers. Default true. Always false for a backfill.",
    }),
    templateId: flexibleToTypeIdSchema("status_tmpl").optional().openapi({
      description:
        "Incident template the first update was written from, as a TypeID or a UUID. Recorded on the update for the template's usage count; the server does not apply the template's text.",
      example: "status_tmpl_11jd3y77zxyyk596ngya1dq91k",
    }),
  }),
  response: incident,
  responseDescription: "The created incident",
  errors: {
    404: "An affected component does not exist or is deleted, or the template does not exist",
  },
  event: (_input, result) => ({
    type: result.backfilled
      ? "status.incident_created"
      : "status.incident_published",
    entityType: "status_incident",
    entityId: result.id,
    payload: {
      kind: result.kind,
      // The status at publish: subscriber mail decides from it, not from a later state.
      status: result.status,
      backfilled: String(result.backfilled),
      notify: String(result.notifySubscribers),
    },
  }),
  handler: async ({ db, actor, body: input }) => {
    assertStatusOfKind(input.kind, input.status);
    const start = toDate(input.scheduledStartAt);
    const end = toDate(input.scheduledEndAt);
    assertWindow(start, end);
    const terminal = input.status === TERMINAL[input.kind];
    const backfill = input.backfill && {
      startedAt: new Date(input.backfill.startedAt),
      resolvedAt: new Date(input.backfill.resolvedAt),
    };
    if (backfill && !terminal)
      throw bad(
        `A past ${input.kind} is logged as ${TERMINAL[input.kind]}. Use that status.`,
      );
    if (backfill && backfill.resolvedAt <= backfill.startedAt)
      throw bad("A past incident must be resolved after it started");
    const ids = input.affectedComponents.map((c) => c.componentId);
    const live = await liveComponentIds(db, ids);
    if (ids.some((id) => !live.has(id))) throw notFound("Component");
    await requireTemplate(db, input.templateId);

    const now = new Date();
    const resolvedAt = backfill?.resolvedAt ?? (terminal ? now : null);
    // A window that has not run keeps its planned start in started_at, never after it completed.
    const planned =
      input.kind === "maintenance" && (input.status === "scheduled" || terminal)
        ? start
        : null;
    const startedAt =
      backfill?.startedAt ??
      (planned && (!resolvedAt || planned <= resolvedAt) ? planned : now);
    const [created] = await db
      .insert(statusIncidents)
      .values({
        kind: input.kind,
        title: input.title,
        status: input.status,
        impact:
          input.kind === "maintenance"
            ? "maintenance"
            : input.impactOverride
              ? (input.impact ?? "none")
              : deriveImpact(
                  input.affectedComponents.map((c) => c.componentStatus),
                ),
        impactOverride:
          input.kind === "incident" && Boolean(input.impactOverride),
        scheduledStartAt: start ?? null,
        scheduledEndAt: end ?? null,
        autoStart: input.autoStart ?? true,
        autoComplete: input.autoComplete ?? true,
        startedAt,
        resolvedAt,
        backfilled: Boolean(backfill),
        // The publish is claimed now: the event below drives the subscriber mail.
        notifySubscribers: !backfill && (input.notifySubscribers ?? true),
        notifiedAt: backfill ? null : now,
        createdBy: actor.principalId,
      })
      .returning({ id: statusIncidents.id });
    const id = created!.id;
    await db.insert(statusIncidentComponents).values(
      input.affectedComponents.map((c) => ({
        incidentId: id,
        componentId: c.componentId,
        componentStatus: c.componentStatus,
      })),
    );
    const holds = holdsComponents(input.kind, input.status);
    await db.insert(statusIncidentUpdates).values({
      incidentId: id,
      status: input.status,
      body: input.body,
      createdBy: actor.principalId,
      templateId: input.templateId ?? null,
      // A past incident's summary belongs to its resolution; a window created running is dated at its start.
      ...(backfill
        ? { createdAt: backfill.resolvedAt }
        : input.kind === "maintenance" && holds
          ? { createdAt: startedAt }
          : {}),
    });
    if (!backfill && holds) await reconcileComponents(db, ids, input.kind, id);
    return incidentById(db, id);
  },
});

const updateIncident = defineQuillsRoute({
  method: "patch",
  path: "/status/incidents/{incidentId}",
  operationId: "updateQuillsStatusIncident",
  summary: "Edit an incident's title, impact, window, automation or components",
  description:
    "Edits an incident or maintenance window without posting a timeline update; status changes go through `postQuillsStatusIncidentUpdate`. Send at least one field. A component list replaces the live links: links to components deleted earlier stay as history, and deleted components in the list are dropped (400 when every sent component is deleted). While the item holds its components, their live statuses are recomputed. A change to the title, the planned window or the publicly visible components sets `detailsEditedAt`. Records a `status.incident_updated` event and sends no subscriber email. Returns 400 when the planned end would not be after the planned start. Requires the `quills:update` permission.",
  action: "update",
  params: incidentParams,
  body: z
    .object({
      title: z.string().trim().min(1).max(200).optional().openapi({
        description: "New title, 1 to 200 characters after trimming",
        example: "Elevated error rates on the API",
      }),
      impact: impact.optional().openapi({
        description:
          "New incident impact. Applied only while the override is on (sent here as `impactOverride: true`, or already on). Ignored for maintenance windows.",
      }),
      impactOverride: z.boolean().optional().openapi({
        description:
          "Incidents: true to keep `impact` as set by hand; false to derive it from the component statuses, recomputed when `affectedComponents` is sent. Ignored for maintenance windows.",
      }),
      affectedComponents: affected.optional().openapi({
        description:
          "Replacement list of affected components with the status each one takes, 1 to 50 entries. Absent: the components stay as they are.",
      }),
      scheduledStartAt: date.nullable().optional().openapi({
        description:
          "New planned start, as ISO 8601 with a UTC offset; null clears it. For a window still `scheduled`, a new start also moves `startedAt`.",
        example: "2026-11-20T02:00:00Z",
      }),
      scheduledEndAt: date.nullable().optional().openapi({
        description:
          "New planned end, as ISO 8601 with a UTC offset; null clears it. Must be after the planned start.",
        example: "2026-11-20T04:00:00Z",
      }),
      autoStart: z.boolean().optional().openapi({
        description:
          "Maintenance windows: whether to start the window automatically at its planned start",
      }),
      autoComplete: z.boolean().optional().openapi({
        description:
          "Maintenance windows: whether to complete the window automatically at its planned end",
      }),
    })
    .refine(someField, "Change at least one field"),
  response: incident,
  responseDescription: "The updated incident",
  errors: {
    404: "Incident not found or deleted, or a sent component does not exist",
  },
  event: (_input, result) => ({
    type: "status.incident_updated",
    entityType: "status_incident",
    entityId: result.id,
  }),
  handler: async ({ db, params: { incidentId }, body: input }) => {
    const existing = await lockIncident(db, incidentId);
    const start = toDate(input.scheduledStartAt);
    const end = toDate(input.scheduledEndAt);
    if (start !== undefined || end !== undefined)
      assertWindow(
        start === undefined ? existing.scheduledStartAt : start,
        end === undefined ? existing.scheduledEndAt : end,
      );
    const same = (a: Date | null, b: Date | null) =>
      (a?.getTime() ?? null) === (b?.getTime() ?? null);
    // A change a status feed reader would hear about: title, window or components.
    let detailsChanged =
      (input.title !== undefined && input.title !== existing.title) ||
      (start !== undefined && !same(start, existing.scheduledStartAt)) ||
      (end !== undefined && !same(end, existing.scheduledEndAt));
    const impactOverride =
      input.impactOverride === undefined
        ? existing.impactOverride
        : existing.kind === "incident" && input.impactOverride;

    let next = input.affectedComponents;
    let replaced: StatusComponentId[] = [];
    if (next) {
      await requireComponents(
        db,
        next.map((c) => c.componentId),
      );
      const previous = await db
        .select({
          componentId: statusIncidentComponents.componentId,
          componentStatus: statusIncidentComponents.componentStatus,
        })
        .from(statusIncidentComponents)
        .where(eq(statusIncidentComponents.incidentId, incidentId));
      const live = await liveComponentIds(db, [
        ...previous.map((link) => link.componentId),
        ...next.map((c) => c.componentId),
      ]);
      // A stale editor that sends a deleted component back does not relink it.
      next = next.filter((c) => live.has(c.componentId));
      if (!next.length)
        throw bad("Every component sent has been deleted. Choose them again.");
      replaced = previous
        .map((link) => link.componentId)
        .filter((id) => live.has(id));
      // Only components every page viewer can see count as a public change.
      const everyone = new Set(
        (
          await db
            .select({
              id: statusComponents.id,
              segmentIds: statusComponents.segmentIds,
            })
            .from(statusComponents)
            .where(
              inArray(statusComponents.id, [...live] as StatusComponentId[]),
            )
        )
          .filter((c) => c.segmentIds.length === 0)
          .map((c) => c.id as string),
      );
      const before = new Map(
        previous
          .filter((link) => everyone.has(link.componentId))
          .map((link) => [link.componentId as string, link.componentStatus]),
      );
      const after = next.filter((c) => everyone.has(c.componentId));
      detailsChanged ||=
        after.length !== before.size ||
        after.some((c) => before.get(c.componentId) !== c.componentStatus);
    }
    await db
      .update(statusIncidents)
      .set({
        title: input.title,
        scheduledStartAt: start,
        scheduledEndAt: end,
        autoStart: input.autoStart,
        autoComplete: input.autoComplete,
        impactOverride:
          input.impactOverride === undefined ? undefined : impactOverride,
        impact:
          existing.kind !== "incident"
            ? undefined
            : impactOverride && input.impact !== undefined
              ? input.impact
              : !impactOverride && next
                ? deriveImpact(next.map((c) => c.componentStatus))
                : undefined,
        // A window that has not started keeps its planned start in started_at.
        startedAt:
          existing.kind === "maintenance" &&
          existing.status === "scheduled" &&
          start
            ? start
            : undefined,
        // The database clock dates updates too, so "edited after the latest update" never turns on skew.
        detailsEditedAt: detailsChanged ? sql`now()` : undefined,
        updatedAt: new Date(),
      })
      .where(eq(statusIncidents.id, incidentId));
    if (next) {
      if (replaced.length)
        await db
          .delete(statusIncidentComponents)
          .where(
            and(
              eq(statusIncidentComponents.incidentId, incidentId),
              inArray(statusIncidentComponents.componentId, replaced),
            ),
          );
      await db.insert(statusIncidentComponents).values(
        next.map((c) => ({
          incidentId,
          componentId: c.componentId,
          componentStatus: c.componentStatus,
        })),
      );
      if (holdsComponents(existing.kind, existing.status))
        await reconcileComponents(
          db,
          [...replaced, ...next.map((c) => c.componentId)],
          existing.kind,
          incidentId,
        );
    }
    return incidentById(db, incidentId);
  },
});

const postUpdate = defineQuillsRoute({
  method: "post",
  path: "/status/incidents/{incidentId}/updates",
  operationId: "postQuillsStatusIncidentUpdate",
  summary: "Post a timeline update: progress, resolve or reopen",
  description:
    "Posts a timeline update and moves the item to its status, which must belong to the item's kind (400 otherwise). A terminal status (`resolved`, `completed`) closes the item and, unless `skipRestore` is true, returns its components to the status the remaining open items set. Moving a closed item to another status reopens it; a backfilled item cannot be reopened (409). Moving a scheduled window to `in_progress` or `verifying` starts it and applies its component statuses. Records `status.incident_resolved` when the update closes the item, and `status.incident_update_posted` otherwise. When the item notifies subscribers, they get an email for each incident update and for a maintenance window that moves from `scheduled` to running. Requires the `quills:update` permission.",
  action: "update",
  params: incidentParams,
  body: z.object({
    status: lifecycle.openapi({
      description:
        "New lifecycle status; it must belong to the item's kind. Incidents: `investigating`, `identified`, `monitoring`, `resolved`. Maintenance windows: `scheduled`, `in_progress`, `verifying`, `completed`.",
    }),
    body,
    skipRestore: z.boolean().optional().openapi({
      description:
        "With a terminal status: true leaves the components at their current status instead of restoring them. Default false.",
    }),
    templateId: flexibleToTypeIdSchema("status_tmpl").optional().openapi({
      description:
        "Incident template the update was written from, as a TypeID or a UUID. Recorded for the template's usage count; the server does not apply the template's text.",
      example: "status_tmpl_11jd3y77zxyyk596ngya1dq91k",
    }),
  }),
  response: incident.extend({
    previousStatus: lifecycle.openapi({
      description: "Lifecycle status the item had before this update",
    }),
  }),
  responseDescription: "The incident with the new update",
  errors: {
    404: "Incident not found or deleted, or the template does not exist",
  },
  event: (_input, result) => ({
    type:
      result.status === TERMINAL[result.kind] &&
      result.previousStatus !== result.status
        ? "status.incident_resolved"
        : "status.incident_update_posted",
    entityType: "status_incident",
    entityId: result.id,
    payload: {
      kind: result.kind,
      status: result.status,
      previousStatus: result.previousStatus,
    },
  }),
  handler: async ({ db, actor, params: { incidentId }, body: input }) => {
    const existing = await lockIncident(db, incidentId);
    const kindOf = existing.kind;
    assertStatusOfKind(kindOf, input.status);
    await requireTemplate(db, input.templateId);
    const wasTerminal = existing.status === TERMINAL[kindOf];
    const becomesTerminal = input.status === TERMINAL[kindOf];
    if (existing.backfilled && !becomesTerminal)
      throw conflict(`A logged past ${kindOf} cannot be reopened`);
    const heldBefore = holdsComponents(kindOf, existing.status);
    const starts =
      kindOf === "maintenance" &&
      existing.status === "scheduled" &&
      holdsComponents(kindOf, input.status);
    const unschedules =
      kindOf === "maintenance" &&
      existing.status !== "scheduled" &&
      input.status === "scheduled";
    const reopens = wasTerminal && !becomesTerminal;
    const now = new Date();
    const pastStart =
      existing.scheduledStartAt && existing.scheduledStartAt <= now;
    const pastEnd = existing.scheduledEndAt && existing.scheduledEndAt <= now;
    // A window's first real start dates started_at, also when it begins after an early completion.
    const firstStart =
      kindOf === "maintenance" &&
      holdsComponents(kindOf, input.status) &&
      !(
        await db
          .select({ id: statusIncidentUpdates.id })
          .from(statusIncidentUpdates)
          .where(
            and(
              eq(statusIncidentUpdates.incidentId, incidentId),
              inArray(statusIncidentUpdates.status, [
                "in_progress",
                "verifying",
              ]),
            ),
          )
          .limit(1)
      ).length;
    await db.insert(statusIncidentUpdates).values({
      incidentId,
      status: input.status,
      body: input.body,
      createdBy: actor.principalId,
      templateId: input.templateId ?? null,
      ...(starts ? { createdAt: now } : {}),
    });
    await db
      .update(statusIncidents)
      .set({
        status: input.status,
        updatedAt: now,
        resolvedAt:
          becomesTerminal && (!wasTerminal || !existing.resolvedAt)
            ? now
            : reopens
              ? null
              : undefined,
        startedAt:
          starts || firstStart
            ? now
            : unschedules && existing.scheduledStartAt
              ? existing.scheduledStartAt
              : kindOf === "maintenance" &&
                  existing.status === "scheduled" &&
                  becomesTerminal &&
                  existing.startedAt > now
                ? now
                : undefined,
        // A window moved back across a bound that has passed would be moved forward again by a scheduler.
        autoComplete:
          kindOf === "maintenance" &&
          (reopens || unschedules) &&
          existing.autoComplete &&
          pastEnd
            ? false
            : undefined,
        autoStart:
          unschedules && existing.autoStart && pastStart ? false : undefined,
      })
      .where(eq(statusIncidents.id, incidentId));
    const recompute = becomesTerminal
      ? heldBefore && !input.skipRestore
      : heldBefore !== holdsComponents(kindOf, input.status);
    if (recompute)
      await reconcileComponents(
        db,
        await linkedComponentIds(db, incidentId),
        kindOf,
        incidentId,
      );
    return {
      ...(await incidentById(db, incidentId)),
      previousStatus: existing.status,
    };
  },
});

const startMaintenance = defineQuillsRoute({
  method: "post",
  path: "/status/incidents/{incidentId}/start",
  operationId: "startQuillsStatusMaintenance",
  summary: "Start a scheduled maintenance window now",
  description:
    "Starts a `scheduled` maintenance window now: sets it to `in_progress`, posts the standard start update, sets `startedAt` to now and applies the window's component statuses. The planned start and end stay as planned. Records a `status.maintenance_started` event, which emails subscribers when the window notifies them. Requires the `quills:update` permission.",
  action: "update",
  params: incidentParams,
  response: incident,
  responseDescription: "The started window",
  errors: {
    404: "Incident not found or deleted",
    409: "The item is an incident, or a maintenance window that is not `scheduled`",
  },
  event: (_input, result) => ({
    type: "status.maintenance_started",
    entityType: "status_incident",
    entityId: result.id,
  }),
  handler: async ({ db, actor, params: { incidentId } }) => {
    if (!(await startMaintenanceWindow(db, incidentId, actor.principalId)))
      throw conflict("Only a scheduled maintenance window can be started");
    return incidentById(db, incidentId);
  },
});

const deleteIncident = defineQuillsRoute({
  method: "delete",
  path: "/status/incidents/{incidentId}",
  operationId: "deleteQuillsStatusIncident",
  summary: "Delete an incident or maintenance window",
  description:
    "Soft-deletes an incident or maintenance window: it leaves the status page and every list. Components it held return to the status that the remaining open items set. Records a `status.incident_deleted` event. Requires the `quills:delete` permission.",
  action: "delete",
  params: incidentParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted item",
      example: "status_incident_01jd3e28jt97kb6cq643dzvmxx",
    }),
  }),
  responseDescription: "The deleted incident",
  errors: { 404: "Incident not found or already deleted" },
  event: ({ params }) => ({
    type: "status.incident_deleted",
    entityType: "status_incident",
    entityId: params.incidentId,
  }),
  handler: async ({ db, params: { incidentId } }) => {
    const existing = await lockIncident(db, incidentId);
    await db
      .update(statusIncidents)
      .set({ deletedAt: new Date() })
      .where(eq(statusIncidents.id, incidentId));
    if (holdsComponents(existing.kind, existing.status))
      await reconcileComponents(
        db,
        await linkedComponentIds(db, incidentId),
        existing.kind,
        incidentId,
      );
    return { id: incidentId };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listIncidents)
  .openapi(...getIncident)
  .openapi(...createIncident)
  .openapi(...updateIncident)
  .openapi(...postUpdate)
  .openapi(...startMaintenance)
  .openapi(...deleteIncident);
