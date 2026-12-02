// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { StatusComponentId, StatusIncidentId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  nullableResponseTimestamp,
  responseTimestamp,
  z,
} from "../../../openapi";
import {
  statusComponentEvents,
  statusComponents,
  statusIncidentComponents,
  statusIncidents,
  statusIncidentUpdates,
  type StatusComponentEventSource,
  type StatusComponentStatus,
} from "../../../database/quills/schema/status";
import { bad, notFound, type Db } from "../help-center/shared";

export { bad, conflict, notFound, type Db } from "../help-center/shared";

/** Least to most severe. */
export const SEVERITY = [
  "operational",
  "under_maintenance",
  "degraded_performance",
  "partial_outage",
  "major_outage",
] as const satisfies readonly StatusComponentStatus[];
export const componentStatus = z.enum(SEVERITY).openapi({
  description:
    "Component status, least to most severe. `operational`: working normally. `under_maintenance`: in planned maintenance; counts as up for uptime. `degraded_performance`: working, but slower or less reliable than usual. `partial_outage`: unavailable for some users or functions. `major_outage`: unavailable for most or all users.",
});
export const kind = z.enum(["incident", "maintenance"]).openapi({
  description:
    "Item type. `incident`: an unplanned problem. `maintenance`: a planned maintenance window.",
});
export const impact = z
  .enum(["none", "minor", "major", "critical", "maintenance"])
  .openapi({
    description:
      "Impact level. `none`, `minor`, `major` and `critical` rate an incident; without an override they derive from the worst affected component status (operational or under maintenance: `none`, degraded performance: `minor`, partial outage: `major`, major outage: `critical`). `maintenance`: always set on maintenance windows.",
  });
export const lifecycle = z
  .enum([
    "investigating",
    "identified",
    "monitoring",
    "resolved",
    "scheduled",
    "in_progress",
    "verifying",
    "completed",
  ])
  .openapi({
    description:
      "Lifecycle status. Incidents use `investigating`, `identified`, `monitoring` and `resolved` (terminal). Maintenance windows use `scheduled`, `in_progress`, `verifying` and `completed` (terminal).",
  });
type Kind = z.output<typeof kind>;
export const STATUSES: Record<Kind, readonly string[]> = {
  incident: ["investigating", "identified", "monitoring", "resolved"],
  maintenance: ["scheduled", "in_progress", "verifying", "completed"],
};
export const TERMINAL: Record<Kind, string> = {
  incident: "resolved",
  maintenance: "completed",
};

/** A maintenance status on an incident (or the reverse) would never match a lifecycle check. */
export function assertStatusOfKind(value: Kind, status: string) {
  if (!STATUSES[value].includes(status))
    throw bad(
      `"${status}" is not ${value === "incident" ? "an incident" : "a maintenance"} status. Use one of: ${STATUSES[value].join(", ")}.`,
    );
}

export const worst = (statuses: readonly StatusComponentStatus[]) =>
  statuses.reduce<StatusComponentStatus>(
    (top, status) =>
      SEVERITY.indexOf(status) > SEVERITY.indexOf(top) ? status : top,
    "operational",
  );

/** The source's impact derivation: maintenance never raises an incident's impact. */
export function deriveImpact(statuses: readonly StatusComponentStatus[]) {
  const rank = {
    operational: 0,
    under_maintenance: 0,
    degraded_performance: 1,
    partial_outage: 2,
    major_outage: 3,
  };
  const top = Math.max(0, ...statuses.map((status) => rank[status]));
  return (["none", "minor", "major", "critical"] as const)[top]!;
}

/** Whether a row in this state holds its components at their affected status. */
export const holdsComponents = (value: string, status: string) =>
  value === "incident"
    ? status !== "resolved"
    : status === "in_progress" || status === "verifying";

/** The live components among `ids`. */
export async function liveComponentIds(db: Db, ids: readonly string[]) {
  if (!ids.length) return new Set<string>();
  const rows = await db
    .select({ id: statusComponents.id })
    .from(statusComponents)
    .where(
      and(
        inArray(statusComponents.id, ids as StatusComponentId[]),
        isNull(statusComponents.deletedAt),
      ),
    );
  return new Set<string>(rows.map((row) => row.id));
}

/** Sets a component's live status and appends the event row that uptime derives from. A same status is a no-op. */
export async function writeComponentStatus(
  db: Db,
  component: { id: StatusComponentId; status: StatusComponentStatus },
  status: StatusComponentStatus,
  source: StatusComponentEventSource,
  incidentId: StatusIncidentId | null,
) {
  if (component.status === status) return false;
  await db
    .update(statusComponents)
    .set({ status, updatedAt: new Date() })
    .where(eq(statusComponents.id, component.id));
  await db
    .insert(statusComponentEvents)
    .values({ componentId: component.id, status, source, incidentId });
  return true;
}

/**
 * Recomputes each component from every open incident and running window that holds it.
 * Components lock in id order after the incident row, so two lifecycle writes cannot deadlock.
 * A deleted component is skipped: an incident that still links it stays resolvable.
 */
export async function reconcileComponents(
  db: Db,
  componentIds: Iterable<string>,
  source: StatusComponentEventSource,
  incidentId: StatusIncidentId,
) {
  for (const id of [...new Set(componentIds)].sort()) {
    const [component] = await db
      .select({ id: statusComponents.id, status: statusComponents.status })
      .from(statusComponents)
      .where(
        and(
          eq(statusComponents.id, id as StatusComponentId),
          isNull(statusComponents.deletedAt),
        ),
      )
      .for("no key update");
    if (!component) continue;
    const held = await db
      .select({ status: statusIncidentComponents.componentStatus })
      .from(statusIncidentComponents)
      .innerJoin(
        statusIncidents,
        eq(statusIncidents.id, statusIncidentComponents.incidentId),
      )
      .where(
        and(
          eq(statusIncidentComponents.componentId, component.id),
          isNull(statusIncidents.deletedAt),
          sql`((${statusIncidents.kind} = 'incident' and ${statusIncidents.status} <> 'resolved')
            or (${statusIncidents.kind} = 'maintenance' and ${statusIncidents.status} in ('in_progress', 'verifying')))`,
        ),
      );
    await writeComponentStatus(
      db,
      component,
      worst(held.map((row) => row.status)),
      source,
      incidentId,
    );
  }
}

/** The component IDs an incident links, deleted components included. */
export const linkedComponentIds = async (db: Db, id: StatusIncidentId) =>
  (
    await db
      .select({ componentId: statusIncidentComponents.componentId })
      .from(statusIncidentComponents)
      .where(eq(statusIncidentComponents.incidentId, id))
  ).map((row) => row.componentId);

/** Locks a live incident for the lifecycle write, before any component, and returns it as it stands. */
export async function lockIncident(db: Db, id: StatusIncidentId) {
  const [row] = await db
    .select()
    .from(statusIncidents)
    .where(and(eq(statusIncidents.id, id), isNull(statusIncidents.deletedAt)))
    .for("no key update");
  if (!row) throw notFound("Incident");
  return row;
}

export const incident = z
  .object({
    id: z.string().openapi({
      description: "Incident or maintenance window ID",
      example: "status_incident_01jd3e28jt97kb6cq643dzvmxx",
    }),
    kind,
    title: z.string().openapi({
      description: "Title shown on the status page",
      example: "Elevated error rates on the API",
    }),
    status: lifecycle.openapi({
      description:
        "Current lifecycle status, set by the latest timeline update. Incidents: `investigating`, `identified`, `monitoring`, `resolved`. Maintenance windows: `scheduled`, `in_progress`, `verifying`, `completed`.",
    }),
    impact,
    impactOverride: z.boolean().openapi({
      description:
        "Whether a teammate set `impact` by hand. False: an incident's impact derives from its affected component statuses. Always false for maintenance windows.",
    }),
    scheduledStartAt: nullableResponseTimestamp.openapi({
      description:
        "Planned start of the maintenance window, in ISO 8601 UTC. Null when no planned start is set.",
      example: "2026-11-20T02:00:00.000Z",
    }),
    scheduledEndAt: nullableResponseTimestamp.openapi({
      description:
        "Planned end of the maintenance window, in ISO 8601 UTC. Null when no planned end is set.",
      example: "2026-11-20T04:00:00.000Z",
    }),
    autoStart: z.boolean().openapi({
      description:
        "Maintenance windows: whether a scheduled sweep starts the window at `scheduledStartAt`, applying its component statuses. A start missed by more than a day is left for a teammate.",
    }),
    autoComplete: z.boolean().openapi({
      description:
        "Maintenance windows: whether a scheduled sweep completes the window at `scheduledEndAt` and restores its components",
    }),
    startedAt: responseTimestamp.openapi({
      description:
        "When the incident started or the window began, in ISO 8601 UTC. A window that has not started holds its planned start here.",
      example: "2026-11-18T14:32:05.000Z",
    }),
    resolvedAt: nullableResponseTimestamp.openapi({
      description:
        "When the incident was resolved or the window completed, in ISO 8601 UTC. Null while it is open.",
      example: "2026-11-18T16:05:41.000Z",
    }),
    backfilled: z.boolean().openapi({
      description:
        "Whether this is a past incident logged after the fact. A backfilled item never notifies subscribers and cannot be reopened.",
    }),
    notifiedAt: nullableResponseTimestamp.openapi({
      description:
        "When the item was published, in ISO 8601 UTC; set at creation even when `notifySubscribers` is false. Null for backfilled items.",
      example: "2026-11-18T14:32:05.000Z",
    }),
    notifySubscribers: z.boolean().openapi({
      description:
        "Whether the item emails status page subscribers: an incident's publish, updates and resolution, and a maintenance window's start. Always false for backfilled items.",
    }),
    detailsEditedAt: nullableResponseTimestamp.openapi({
      description:
        "When an edit last changed the title, the planned window or the publicly visible components, in ISO 8601 UTC. Null when never edited that way. The status RSS feed adds an entry for an edit made after the latest update.",
      example: "2026-11-18T15:10:00.000Z",
    }),
    createdBy: z.string().nullable().openapi({
      description:
        "Principal ID of the teammate who created it. Null when no author is recorded.",
      example: "principal_01jd3gqapenecfseczp11hygcp",
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the record was created, in ISO 8601 UTC",
      example: "2026-11-18T14:32:05.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "When the record last changed, in ISO 8601 UTC",
      example: "2026-11-18T16:05:41.000Z",
    }),
    affectedComponents: z
      .array(
        z.object({
          componentId: z.string().openapi({
            description: "Affected component ID",
            example: "status_component_11jd3kfbf5kznwj47tan9zt24m",
          }),
          componentStatus: componentStatus.openapi({
            description:
              "Status the item holds the component at: while an incident is open, or while a maintenance window is `in_progress` or `verifying`. A component affected by several items shows the most severe one.",
          }),
          name: z.string().openapi({
            description: "Component name",
            example: "API",
          }),
          segmentIds: z.array(z.string()).openapi({
            description:
              "Segment IDs the component is gated to. Empty: every status page viewer sees it.",
            example: ["segment_11jd3pq5e6eycndy0yp57rcybv"],
          }),
        }),
      )
      .openapi({
        description:
          "Live components the item affects, in page order. Deleted components are left out.",
      }),
    updates: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Timeline update ID",
            example: "status_update_01jd3ee0zbgj09tqm83xssss6y",
          }),
          status: lifecycle.openapi({
            description: "Lifecycle status that this update set",
          }),
          body: z.string().openapi({
            description: "Update text shown on the status page",
            example: "We identified a faulty deploy and are rolling it back.",
          }),
          createdBy: z.string().nullable().openapi({
            description:
              "Principal ID of the teammate who posted it. Null for updates the system posts, such as automatic maintenance starts and completions.",
            example: "principal_01jd3gqapenecfseczp11hygcp",
          }),
          templateId: z.string().nullable().openapi({
            description:
              "Incident template the update cites. Null when none was used or the template was deleted.",
            example: "status_tmpl_11jd3y77zxyyk596ngya1dq91k",
          }),
          createdAt: responseTimestamp.openapi({
            description: "When the update was posted, in ISO 8601 UTC",
            example: "2026-11-18T14:48:12.000Z",
          }),
        }),
      )
      .openapi({ description: "Timeline updates, oldest first" }),
  })
  .openapi("QuillsStatusIncident");
export const incidentParams = z.object({
  incidentId: flexibleToTypeIdSchema("status_incident").openapi({
    description: "Incident or maintenance window ID, as a TypeID or a UUID",
    example: "status_incident_01jd3e28jt97kb6cq643dzvmxx",
  }),
});

/** Incidents with their live components and full timeline, in the order of `ids`. */
export async function incidentDetails(db: Db, ids: StatusIncidentId[]) {
  if (!ids.length) return [];
  const rows = await db
    .select({
      id: statusIncidents.id,
      kind: statusIncidents.kind,
      title: statusIncidents.title,
      status: statusIncidents.status,
      impact: statusIncidents.impact,
      impactOverride: statusIncidents.impactOverride,
      scheduledStartAt: statusIncidents.scheduledStartAt,
      scheduledEndAt: statusIncidents.scheduledEndAt,
      autoStart: statusIncidents.autoStart,
      autoComplete: statusIncidents.autoComplete,
      startedAt: statusIncidents.startedAt,
      resolvedAt: statusIncidents.resolvedAt,
      backfilled: statusIncidents.backfilled,
      notifiedAt: statusIncidents.notifiedAt,
      notifySubscribers: statusIncidents.notifySubscribers,
      detailsEditedAt: statusIncidents.detailsEditedAt,
      createdBy: statusIncidents.createdBy,
      createdAt: statusIncidents.createdAt,
      updatedAt: statusIncidents.updatedAt,
    })
    .from(statusIncidents)
    .where(
      and(inArray(statusIncidents.id, ids), isNull(statusIncidents.deletedAt)),
    );
  // A deleted component is off the page; leaving it out keeps an editor from resubmitting it.
  const links = await db
    .select({
      incidentId: statusIncidentComponents.incidentId,
      componentId: statusIncidentComponents.componentId,
      componentStatus: statusIncidentComponents.componentStatus,
      name: statusComponents.name,
      segmentIds: statusComponents.segmentIds,
    })
    .from(statusIncidentComponents)
    .innerJoin(
      statusComponents,
      eq(statusComponents.id, statusIncidentComponents.componentId),
    )
    .where(
      and(
        inArray(statusIncidentComponents.incidentId, ids),
        isNull(statusComponents.deletedAt),
      ),
    )
    .orderBy(asc(statusComponents.position), asc(statusComponents.id));
  const updates = await db
    .select({
      incidentId: statusIncidentUpdates.incidentId,
      id: statusIncidentUpdates.id,
      status: statusIncidentUpdates.status,
      body: statusIncidentUpdates.body,
      createdBy: statusIncidentUpdates.createdBy,
      templateId: statusIncidentUpdates.templateId,
      createdAt: statusIncidentUpdates.createdAt,
    })
    .from(statusIncidentUpdates)
    .where(inArray(statusIncidentUpdates.incidentId, ids))
    .orderBy(
      asc(statusIncidentUpdates.createdAt),
      asc(statusIncidentUpdates.id),
    );
  return ids.flatMap((id) => {
    const row = rows.find((r) => r.id === id);
    if (!row) return [];
    return [
      {
        ...row,
        affectedComponents: links
          .filter((link) => link.incidentId === id)
          .map(({ incidentId: _, ...link }) => link),
        updates: updates
          .filter((update) => update.incidentId === id)
          .map(({ incidentId: _, ...update }) => update),
      },
    ];
  });
}

export async function incidentById(db: Db, id: StatusIncidentId) {
  const [found] = await incidentDetails(db, [id]);
  if (!found) throw notFound("Incident");
  return found;
}
