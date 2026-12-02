import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  sql,
} from "drizzle-orm";
import type { StatusComponentId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../../openapi";
import {
  statusComponentEvents,
  statusComponentGroups,
  statusComponents,
  statusIncidents,
  statusSubscriptions,
  type StatusComponentStatus,
} from "../../../database/quills/schema/status";
import { defineQuillsRoute } from "../../framework/define-route";
import { readStatusSettings } from "./settings";
import {
  componentStatus,
  incident,
  incidentDetails,
  worst,
  type Db,
} from "./shared";

const DAY = 24 * 60 * 60 * 1000;
/** Statuses that do not count against uptime. */
const UP = new Set<StatusComponentStatus>(["operational", "under_maintenance"]);

const uptimeDay = z.object({
  date: z.string().openapi({
    description: "UTC calendar day, in YYYY-MM-DD form",
    example: "2026-11-18",
  }),
  worstStatus: componentStatus.openapi({
    description:
      "Most severe status the component had at any time that day: `operational`, `under_maintenance`, `degraded_performance`, `partial_outage` or `major_outage`",
  }),
  uptimePct: z.number().openapi({
    description:
      "Share of the day spent `operational` or `under_maintenance`, as a percentage from 0 to 100 rounded to two decimals. Today counts only up to now.",
    example: 99.86,
  }),
});
const uptimeSeries = z.object({
  componentId: z.string().openapi({
    description: "Component ID",
    example: "status_component_11jd3kfbf5kznwj47tan9zt24m",
  }),
  days: z.array(uptimeDay).openapi({
    description:
      "One entry per UTC day of the window, oldest first, ending today",
  }),
});

/**
 * The source's daily uptime from the append-only status log: a status holds from its event
 * until the next one. Each UTC day reports its worst status and the share of time in an up
 * status; today is clipped at `now`. `windowDays` entries, oldest first.
 */
export function uptimeDays(
  events: { status: StatusComponentStatus; createdAt: Date }[],
  initial: StatusComponentStatus,
  windowDays: number,
  now = new Date(),
) {
  const end = now.getTime();
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const start = today - (windowDays - 1) * DAY;
  const days = Array.from({ length: windowDays }, () => ({
    up: 0,
    total: 0,
    top: "operational" as StatusComponentStatus,
  }));
  /** Adds one status span to the days it covers: one pass, each span touches only its own days. */
  const add = (from: number, to: number, status: StatusComponentStatus) => {
    for (let at = from; at < to;) {
      const day = Math.floor((at - start) / DAY);
      const next = Math.min(start + (day + 1) * DAY, to);
      const bucket = days[day]!;
      bucket.total += next - at;
      if (UP.has(status)) bucket.up += next - at;
      bucket.top = worst([bucket.top, status]);
      at = next;
    }
  };
  let cursor = start;
  let status = initial;
  for (const event of [...events].sort((a, b) => +a.createdAt - +b.createdAt)) {
    const at = Math.max(event.createdAt.getTime(), start);
    if (at > end) break;
    if (at > cursor) add(cursor, at, status);
    cursor = Math.max(cursor, at);
    status = event.status;
  }
  if (cursor < end) add(cursor, end, status);
  return days
    .slice(0, Math.ceil((end - start) / DAY))
    .map(({ up, total, top }, index) => ({
      date: new Date(start + index * DAY).toISOString().slice(0, 10),
      worstStatus: top,
      uptimePct: total > 0 ? Math.round((up / total) * 10000) / 100 : 100,
    }));
}

/** Uptime for the live components among `ids`, from the events in the window and the status at its start. */
export async function uptimeSeriesFor(
  db: Db,
  ids: StatusComponentId[],
  windowDays: number,
) {
  if (!ids.length) return [];
  const now = new Date();
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) -
      (windowDays - 1) * DAY,
  );
  // Each live component with its status at the window start: one indexed row per component.
  const e = statusComponentEvents;
  const last = db
    .select({ status: e.status })
    .from(e)
    .where(and(eq(e.componentId, statusComponents.id), lte(e.createdAt, start)))
    .orderBy(desc(e.createdAt))
    .limit(1)
    .as("last");
  const baseline = await db
    .select({ componentId: statusComponents.id, status: last.status })
    .from(statusComponents)
    .leftJoinLateral(last, sql`true`)
    .where(
      and(
        inArray(statusComponents.id, ids),
        isNull(statusComponents.deletedAt),
      ),
    );
  if (!baseline.length) return [];
  const events = await db
    .select({
      componentId: e.componentId,
      status: e.status,
      createdAt: e.createdAt,
    })
    .from(e)
    .where(
      and(
        inArray(
          e.componentId,
          baseline.map((row) => row.componentId),
        ),
        gt(e.createdAt, start),
        lte(e.createdAt, now),
      ),
    )
    .orderBy(asc(e.createdAt));
  const byComponent = new Map<string, typeof events>();
  for (const event of events) {
    const list = byComponent.get(event.componentId);
    if (list) list.push(event);
    else byComponent.set(event.componentId, [event]);
  }
  return baseline.map(({ componentId, status }) => ({
    componentId,
    days: uptimeDays(
      byComponent.get(componentId) ?? [],
      // No history before the window reads as the column default.
      status ?? "operational",
      windowDays,
      now,
    ),
  }));
}

const getUptime = defineQuillsRoute({
  method: "get",
  path: "/status/uptime",
  operationId: "getQuillsStatusUptime",
  summary: "Get daily uptime for status components",
  description:
    "Returns daily uptime for the requested components over the last `windowDays` UTC days, derived from the component status history: a status holds from its change until the next one. Unknown and deleted components are left out. Works while the status page is unpublished. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    componentIds: z
      .string()
      .max(5000)
      .transform((value) => value.split(",").filter(Boolean))
      .pipe(z.array(flexibleToTypeIdSchema("status_component")).min(1).max(50))
      .openapi({
        type: "string",
        description:
          "Comma-separated component IDs (TypeIDs or UUIDs), 1 to 50",
        example:
          "status_component_11jd3kfbf5kznwj47tan9zt24m,status_component_11jd3pzx45hy43kwjrp1xpa7z3",
      }),
    windowDays: z.coerce.number().int().min(1).max(365).default(90).openapi({
      description: "Number of UTC days to cover, ending today, 1 to 365",
      example: 90,
    }),
  }),
  response: z.object({
    series: z.array(uptimeSeries).openapi({
      description: "One series per live requested component",
    }),
  }),
  responseDescription: "One series per live component",
  handler: async ({ db, query }) => ({
    series: await uptimeSeriesFor(db, query.componentIds, query.windowDays),
  }),
});

const lean = z.object({
  id: z.string().openapi({
    description: "Component ID",
    example: "status_component_11jd3kfbf5kznwj47tan9zt24m",
  }),
  name: z.string().openapi({ description: "Component name", example: "API" }),
  status: componentStatus,
});
const getSummary = defineQuillsRoute({
  method: "get",
  path: "/status/summary",
  operationId: "getQuillsStatusSummary",
  summary: "Get the status page overview",
  description:
    "Returns the teammate overview of the status page: whether it is published, the overall status derived from all live components, components by group, open incidents, running and upcoming maintenance (at most 20 of each), average 90-day uptime, and subscriber and incident counts. Segment gates do not hide anything here. Works while the page is unpublished. Requires the `quills:read` permission.",
  action: "read",
  response: z.object({
    enabled: z.boolean().openapi({
      description:
        "Whether the status page publish switch is on. The public page also needs the statusPage module flag.",
    }),
    topLevelStatus: componentStatus.openapi({
      description:
        "Overall status: the most severe status of any live component, `operational` when there are none. Values: `operational`, `under_maintenance`, `degraded_performance`, `partial_outage`, `major_outage`.",
    }),
    groups: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Group ID",
            example: "status_group_01jd3j8fssz5awsh8vhtpre95b",
          }),
          name: z.string().openapi({
            description: "Group name",
            example: "Core services",
          }),
          components: z.array(lean).openapi({
            description:
              "Live components in the group, in position order. Can be empty.",
          }),
        }),
      )
      .openapi({ description: "Every group, in position order" }),
    ungroupedComponents: z.array(lean).openapi({
      description: "Live components in no group, in position order",
    }),
    activeIncidents: z.array(incident).openapi({
      description: "Open incidents, newest created first, at most 20",
    }),
    liveMaintenance: z.array(incident).openapi({
      description:
        "Running maintenance windows (`in_progress` or `verifying`), newest created first, at most 20",
    }),
    upcomingMaintenance: z.array(incident).openapi({
      description:
        "Scheduled maintenance windows, earliest planned start first and those without one last, at most 20",
    }),
    uptime90d: z.number().nullable().openapi({
      description:
        "Average daily uptime over the last 90 UTC days across all live components, as a percentage from 0 to 100. Null when there are no live components.",
      example: 99.72,
    }),
    subscribers: z
      .object({
        total: z.number().openapi({
          description: "All subscriptions, unsubscribed ones included",
          example: 412,
        }),
        active: z.number().openapi({
          description: "Subscriptions that are not unsubscribed",
          example: 389,
        }),
        unsubscribed: z.number().openapi({
          description: "Subscriptions that opted out",
          example: 23,
        }),
        newLast7d: z.number().openapi({
          description: "Active subscriptions created in the last 7 days",
          example: 12,
        }),
      })
      .openapi({ description: "Status page subscriber counts" }),
    incidentsLast30d: z.number().openapi({
      description:
        "Incidents (not maintenance windows) that started in the last 30 days, deleted ones excluded",
      example: 3,
    }),
  }),
  responseDescription: "The overview",
  handler: async ({ db }) => {
    const now = Date.now();
    const settings = await readStatusSettings(db);
    const groups = await db
      .select({
        id: statusComponentGroups.id,
        name: statusComponentGroups.name,
      })
      .from(statusComponentGroups)
      .orderBy(
        asc(statusComponentGroups.position),
        asc(statusComponentGroups.id),
      );
    const components = await db
      .select({
        id: statusComponents.id,
        name: statusComponents.name,
        status: statusComponents.status,
        groupId: statusComponents.groupId,
      })
      .from(statusComponents)
      .where(isNull(statusComponents.deletedAt))
      .orderBy(asc(statusComponents.position), asc(statusComponents.id));
    const open = (
      type: "incident" | "maintenance",
      statuses: ("in_progress" | "verifying" | "scheduled")[],
    ) =>
      db
        .select({ id: statusIncidents.id })
        .from(statusIncidents)
        .where(
          and(
            isNull(statusIncidents.deletedAt),
            isNull(statusIncidents.resolvedAt),
            eq(statusIncidents.kind, type),
            statuses.length
              ? inArray(statusIncidents.status, statuses)
              : undefined,
          ),
        );
    const ids = <T>(rows: { id: T }[]) => rows.map((row) => row.id);
    const active = ids(
      await open("incident", [])
        .orderBy(desc(statusIncidents.createdAt), desc(statusIncidents.id))
        .limit(20),
    );
    const running = ids(
      await open("maintenance", ["in_progress", "verifying"])
        .orderBy(desc(statusIncidents.createdAt), desc(statusIncidents.id))
        .limit(20),
    );
    const upcoming = ids(
      await open("maintenance", ["scheduled"])
        .orderBy(
          sql`${statusIncidents.scheduledStartAt} asc nulls last`,
          asc(statusIncidents.id),
        )
        .limit(20),
    );
    const uptime = await uptimeSeriesFor(
      db,
      components.map((c) => c.id),
      90,
    );
    const days = uptime.flatMap((series) => series.days);
    const [subscriptions] = await db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`(count(*) filter (where ${statusSubscriptions.unsubscribedAt} is null))::int`,
        recent: sql<number>`(count(*) filter (where ${statusSubscriptions.unsubscribedAt} is null and ${statusSubscriptions.createdAt} >= ${new Date(now - 7 * DAY)}))::int`,
      })
      .from(statusSubscriptions);
    const [incidents] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(statusIncidents)
      .where(
        and(
          eq(statusIncidents.kind, "incident"),
          isNull(statusIncidents.deletedAt),
          gte(statusIncidents.startedAt, new Date(now - 30 * DAY)),
        ),
      );
    const leanOf = ({ id, name, status }: (typeof components)[number]) => ({
      id,
      name,
      status,
    });
    return {
      enabled: settings.enabled,
      topLevelStatus: worst(components.map((c) => c.status)),
      groups: groups.map((group) => ({
        ...group,
        components: components
          .filter((c) => c.groupId === group.id)
          .map(leanOf),
      })),
      ungroupedComponents: components.filter((c) => !c.groupId).map(leanOf),
      activeIncidents: await incidentDetails(db, active),
      liveMaintenance: await incidentDetails(db, running),
      upcomingMaintenance: await incidentDetails(db, upcoming),
      uptime90d: days.length
        ? days.reduce((sum, day) => sum + day.uptimePct, 0) / days.length
        : null,
      subscribers: {
        total: subscriptions!.total,
        active: subscriptions!.active,
        unsubscribed: subscriptions!.total - subscriptions!.active,
        newLast7d: subscriptions!.recent,
      },
      incidentsLast30d: incidents!.n,
    };
  },
});

const clearHistory = defineQuillsRoute({
  method: "post",
  path: "/status/history/clear",
  operationId: "clearQuillsStatusHistory",
  summary: "Clear resolved incidents and the uptime history",
  description:
    "Permanently deletes every resolved incident and completed maintenance window (soft-deleted ones included) with its timeline, and the whole component status log that uptime derives from. Components, groups, templates, subscribers and open items stay. Cannot be undone. Records a `status.history_cleared` event with the counts. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    incidents: z.number().openapi({
      description: "Number of incidents and maintenance windows deleted",
      example: 27,
    }),
    events: z.number().openapi({
      description: "Number of component status log entries deleted",
      example: 154,
    }),
  }),
  responseDescription: "How many rows were removed",
  event: ({ workspaceId }, result) => ({
    type: "status.history_cleared",
    entityType: "workspace",
    entityId: workspaceId,
    payload: {
      incidents: String(result.incidents),
      events: String(result.events),
    },
  }),
  handler: async ({ db }) => {
    const incidents = await db
      .delete(statusIncidents)
      .where(isNotNull(statusIncidents.resolvedAt));
    const events = await db.delete(statusComponentEvents);
    return { incidents: incidents.rowCount ?? 0, events: events.rowCount ?? 0 };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getSummary)
  .openapi(...getUptime)
  .openapi(...clearHistory);
