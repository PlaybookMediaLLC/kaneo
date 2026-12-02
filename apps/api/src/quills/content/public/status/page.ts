import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { StatusComponentGroupId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, responseTimestamp, z } from "../../../../openapi";
import { settings } from "../../../../database/quills/schema/auth";
import {
  statusComponentGroups,
  statusIncidents,
} from "../../../../database/quills/schema/status";
import { defineQuillsRoute } from "../../../framework/define-route";
import { publicUrl, rssDocument } from "../../../portal/feedback/feeds";
import { portalPaths } from "../../../portal/paths";
import { uptimeSeriesFor } from "../../status/overview";
import { componentStatus, worst } from "../../status/shared";
import {
  notFound,
  openStatusPage,
  publicIncident,
  publicIncidents,
  visibleComponents,
  visibleIncident,
  type Db,
} from "./visibility";

// The public status page (portal audience, sign-in optional). Each route answers 404 while the
// page is closed to the caller, as a missing incident does, so a closed page reveals nothing.

const DAY = 24 * 60 * 60 * 1000;
const RECENT_DAYS = 14;
const errors = {
  404: "The status page is not open to the caller, or the incident does not exist or is not visible to them",
};
/** Who may call these routes, appended to each description. */
const access =
  "Sign-in is optional. The status page must be published with the statusPage module on, the private-portal gate must pass and the page audience must admit the caller; otherwise the route answers 404, as for a missing incident. Components gated to segments, and incidents that affect only such components, are hidden from non-members.";

const component = z.object({
  id: z.string().openapi({
    description: "Component ID",
    example: "status_component_11jd3kfbf5kznwj47tan9zt24m",
  }),
  name: z.string().openapi({ description: "Component name", example: "API" }),
  description: z.string().nullable().openapi({
    description:
      "Short description shown with the component. Null when none is set.",
    example: "REST API and webhooks",
  }),
  status: componentStatus,
  showUptime: z.boolean().openapi({
    description:
      "Whether the page shows the component's uptime. When true, `uptime` has a series for it.",
  }),
});
const uptimeSeries = z.object({
  componentId: z.string().openapi({
    description: "Component ID",
    example: "status_component_11jd3kfbf5kznwj47tan9zt24m",
  }),
  days: z
    .array(
      z.object({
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
      }),
    )
    .openapi({
      description:
        "One entry per UTC day of the window, oldest first, ending today",
    }),
});

/** Visible incident IDs that match `where`, in order. */
const incidentIds = async (
  db: Db,
  segmentIds: string[],
  where: SQL | undefined,
  orderBy: SQL[],
  limit: number,
) =>
  (
    await db
      .select({ id: statusIncidents.id })
      .from(statusIncidents)
      .where(and(visibleIncident(segmentIds), where))
      .orderBy(...orderBy)
      .limit(limit)
  ).map((row) => row.id);

const newestFirst = [desc(statusIncidents.startedAt), desc(statusIncidents.id)];

const page = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/status",
  operationId: "getQuillsPublicStatusPage",
  summary: "Get the public status page",
  description: `Returns the public status page as the caller may see it: visible components by group, the overall status they derive, open incidents and running maintenance, upcoming maintenance, incidents resolved in the last 14 days and 90-day uptime for components that show it. At most 50 open and 50 upcoming items. ${access}`,
  action: "read",
  response: z.object({
    pageDescription: z.string().nullable().openapi({
      description:
        "Description from the status page settings. Null when none is set.",
      example: "Live status of the Example Co. app and API.",
    }),
    topLevelStatus: componentStatus.openapi({
      description:
        "Overall status: the most severe status of the components the caller can see, `operational` when there are none. Values: `operational`, `under_maintenance`, `degraded_performance`, `partial_outage`, `major_outage`.",
    }),
    activeIncidentCount: z.number().openapi({
      description:
        "Number of open incidents in `activeIncidents`, running maintenance windows excluded",
      example: 1,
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
          collapsed: z.boolean().openapi({
            description: "Whether the page shows the group collapsed",
          }),
          components: z.array(component).openapi({
            description: "Visible components in the group, in position order",
          }),
        }),
      )
      .openapi({
        description:
          "Groups with at least one visible component, in position order",
      }),
    ungroupedComponents: z.array(component).openapi({
      description: "Visible components in no group, in position order",
    }),
    activeIncidents: z.array(publicIncident).openapi({
      description:
        "Open incidents and running maintenance windows (`in_progress` or `verifying`), latest start first, at most 50",
    }),
    upcomingMaintenance: z.array(publicIncident).openapi({
      description:
        "Scheduled maintenance windows, earliest planned start first and those without one last, at most 50",
    }),
    recentIncidents: z
      .array(
        z.object({
          date: z.string().openapi({
            description: "UTC day the incidents started, in YYYY-MM-DD form",
            example: "2026-11-18",
          }),
          incidents: z.array(publicIncident).openapi({
            description: "Incidents that started that day, latest start first",
          }),
        }),
      )
      .openapi({
        description:
          "Resolved incidents that started within `recentWindow`, grouped by UTC start day, newest day first. Days without incidents are left out. At most 100 incidents.",
      }),
    recentWindow: z
      .object({
        start: responseTimestamp.openapi({
          description:
            "Start of the span: midnight UTC 14 days before today. Pass it as `before` to the history route to continue after `recentIncidents`.",
          example: "2026-11-17T00:00:00.000Z",
        }),
        days: z.number().openapi({
          description: "Length of the span in days",
          example: 14,
        }),
      })
      .openapi({ description: "The span that `recentIncidents` covers" }),
    uptime: z.array(uptimeSeries).openapi({
      description:
        "Daily uptime over the last 90 UTC days for each visible component with `showUptime` on",
    }),
  }),
  responseDescription: "The status page",
  errors,
  handler: async ({ db, caller }) => {
    const { page, segmentIds } = await openStatusPage(db, caller);
    const components = await visibleComponents(db, segmentIds);
    const groupIds = [
      ...new Set(components.flatMap((c) => (c.groupId ? [c.groupId] : []))),
    ] as StatusComponentGroupId[];
    const groups = groupIds.length
      ? await db
          .select({
            id: statusComponentGroups.id,
            name: statusComponentGroups.name,
            collapsed: statusComponentGroups.collapsed,
          })
          .from(statusComponentGroups)
          .where(inArray(statusComponentGroups.id, groupIds))
          .orderBy(
            asc(statusComponentGroups.position),
            asc(statusComponentGroups.id),
          )
      : [];
    const now = new Date();
    const start = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) -
        RECENT_DAYS * DAY,
    );
    const active = await publicIncidents(
      db,
      await incidentIds(
        db,
        segmentIds,
        or(
          and(
            eq(statusIncidents.kind, "incident"),
            isNull(statusIncidents.resolvedAt),
          ),
          and(
            eq(statusIncidents.kind, "maintenance"),
            inArray(statusIncidents.status, ["in_progress", "verifying"]),
          ),
        ),
        newestFirst,
        50,
      ),
      segmentIds,
    );
    const upcoming = await publicIncidents(
      db,
      await incidentIds(
        db,
        segmentIds,
        and(
          eq(statusIncidents.kind, "maintenance"),
          eq(statusIncidents.status, "scheduled"),
        ),
        [
          sql`${statusIncidents.scheduledStartAt} asc nulls last`,
          asc(statusIncidents.id),
        ],
        50,
      ),
      segmentIds,
    );
    const recent = await publicIncidents(
      db,
      await incidentIds(
        db,
        segmentIds,
        and(
          eq(statusIncidents.kind, "incident"),
          isNotNull(statusIncidents.resolvedAt),
          gte(statusIncidents.startedAt, start),
        ),
        newestFirst,
        100,
      ),
      segmentIds,
    );
    const days = new Map<string, typeof recent>();
    for (const incident of recent) {
      const date = incident.startedAt.toISOString().slice(0, 10);
      days.set(date, [...(days.get(date) ?? []), incident]);
    }
    const view = ({ groupId: _, ...c }: (typeof components)[number]) => c;
    return {
      pageDescription: page.pageDescription,
      topLevelStatus: worst(components.map((c) => c.status)),
      activeIncidentCount: active.filter((i) => i.kind === "incident").length,
      groups: groups
        .map((group) => ({
          ...group,
          components: components
            .filter((c) => c.groupId === group.id)
            .map(view),
        }))
        .filter((group) => group.components.length),
      ungroupedComponents: components.filter((c) => !c.groupId).map(view),
      activeIncidents: active,
      upcomingMaintenance: upcoming,
      recentIncidents: [...days].map(([date, incidents]) => ({
        date,
        incidents,
      })),
      recentWindow: { start, days: RECENT_DAYS },
      uptime: await uptimeSeriesFor(
        db,
        components.filter((c) => c.showUptime).map((c) => c.id),
        90,
      ),
    };
  },
});

const incident = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/status/incidents/{incidentId}",
  operationId: "getQuillsPublicStatusIncident",
  summary: "Get a public incident or maintenance window",
  description: `Returns one incident or maintenance window with its timeline, as the caller may see it. A missing or deleted incident, one with no component the caller can see and a closed page all answer 404 alike. ${access}`,
  action: "read",
  params: z.object({
    incidentId: flexibleToTypeIdSchema("status_incident").openapi({
      description: "Incident or maintenance window ID, as a TypeID or a UUID",
      example: "status_incident_01jd3e28jt97kb6cq643dzvmxx",
    }),
  }),
  response: publicIncident,
  responseDescription: "The incident with its timeline",
  errors,
  handler: async ({ db, caller, params }) => {
    const { segmentIds } = await openStatusPage(db, caller);
    const [found] = await publicIncidents(db, [params.incidentId], segmentIds);
    if (!found) throw notFound("Incident");
    return found;
  },
});

const uptime = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/status/uptime",
  operationId: "getQuillsPublicStatusUptime",
  summary: "Get daily uptime for visible status components",
  description: `Returns daily uptime over the last \`windowDays\` UTC days for the requested components that the caller can see. Hidden, deleted and unknown components are left out. ${access}`,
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
      description: "One series per visible requested component",
    }),
  }),
  responseDescription: "One series per visible component",
  errors,
  handler: async ({ db, caller, query }) => {
    const { segmentIds } = await openStatusPage(db, caller);
    const visible = new Set<string>(
      (await visibleComponents(db, segmentIds)).map((c) => c.id),
    );
    return {
      series: await uptimeSeriesFor(
        db,
        query.componentIds.filter((id) => visible.has(id)),
        query.windowDays,
      ),
    };
  },
});

const history = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/status/history",
  operationId: "listQuillsPublicStatusHistory",
  summary: "List resolved incidents and completed maintenance",
  description: `Lists resolved incidents and completed maintenance windows, latest start first. Pass the page's \`recentWindow.start\` as \`before\` to continue after the incidents the page lists; maintenance windows are not on the page and are always included. Uses cursor pagination: pass \`nextCursor\` as \`cursor\` for the next page. ${access}`,
  action: "read",
  query: z.object({
    cursor: flexibleToTypeIdSchema("status_incident").optional().openapi({
      description:
        "The previous page's `nextCursor`: returns the items that follow it, latest start first. Absent: the first page.",
      example: "status_incident_11jd39s346q3d25vt4f5v37e3s",
    }),
    limit: z.coerce.number().int().min(1).max(50).default(20).openapi({
      description: "Maximum number of items to return, 1 to 50",
      example: 20,
    }),
    before: z.iso.datetime({ offset: true }).max(64).optional().openapi({
      description:
        "ISO 8601 time with a UTC offset. Leaves out incidents that started at or after it; maintenance windows are not filtered. Absent: no time filter.",
      example: "2026-11-17T00:00:00Z",
    }),
  }),
  response: z.object({
    items: z.array(publicIncident).openapi({
      description: "The page of resolved incidents and completed windows",
    }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Cursor for the next page: the ID of the last item on this page. Null on the last page.",
      example: "status_incident_11jd39s346q3d25vt4f5v37e3s",
    }),
  }),
  responseDescription: "A page of history",
  errors,
  handler: async ({ db, caller, query }) => {
    const { segmentIds } = await openStatusPage(db, caller);
    // Compared in SQL: a JS Date drops the stored microseconds and would repeat or skip rows.
    const after =
      query.cursor &&
      db
        .select({ startedAt: statusIncidents.startedAt })
        .from(statusIncidents)
        .where(eq(statusIncidents.id, query.cursor));
    const ids = await incidentIds(
      db,
      segmentIds,
      and(
        isNotNull(statusIncidents.resolvedAt),
        query.before
          ? or(
              ne(statusIncidents.kind, "incident"),
              lt(statusIncidents.startedAt, new Date(query.before)),
            )
          : undefined,
        after && query.cursor
          ? or(
              lt(statusIncidents.startedAt, after),
              and(
                eq(statusIncidents.startedAt, after),
                lt(statusIncidents.id, query.cursor),
              ),
            )
          : undefined,
      ),
      newestFirst,
      query.limit + 1,
    );
    const items = await publicIncidents(
      db,
      ids.slice(0, query.limit),
      segmentIds,
    );
    return {
      items,
      nextCursor: ids.length > query.limit ? ids[query.limit - 1]! : null,
    };
  },
});

type FeedItem = z.output<typeof publicIncident> & {
  detailsEditedAt: Date | null;
};
type FeedEntry = Parameters<typeof rssDocument>[0]["items"][number];

/**
 * The source's feed entries of one incident: one per update, and one more for a details edit after
 * the latest update. Each names the status it set and carries the window and services as they are now.
 */
function feedEntries(workspaceId: string, item: FeedItem) {
  const link = portalPaths.statusIncident(workspaceId, item.id);
  const title = (status: string) =>
    `${item.kind === "maintenance" ? "Maintenance: " : ""}${item.title} (${status.replace(/_/g, " ")})`;
  const context = [
    ...(item.kind === "maintenance" && item.scheduledStartAt
      ? [
          item.scheduledEndAt
            ? `Window: ${item.scheduledStartAt.toUTCString()} to ${item.scheduledEndAt.toUTCString()}`
            : `Starts: ${item.scheduledStartAt.toUTCString()}`,
        ]
      : []),
    ...(item.affectedComponents.length
      ? [`Affected: ${item.affectedComponents.map((c) => c.name).join(", ")}`]
      : []),
  ];
  const entries: FeedEntry[] = item.updates.map((update) => ({
    title: title(update.status),
    description: [update.body.slice(0, 500), ...context].join(" · "),
    publishedAt: update.createdAt,
    link,
    guid: `${link}#${update.id}`,
  }));
  const latest = Math.max(0, ...entries.map((e) => +e.publishedAt));
  if (item.detailsEditedAt && +item.detailsEditedAt > latest)
    entries.push({
      title: title(item.status),
      description: ["Details updated", ...context].join(" · "),
      publishedAt: item.detailsEditedAt,
      link,
      guid: `${link}#edited-${+item.detailsEditedAt}`,
    });
  return entries;
}

const feed = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/status/rss.xml",
  operationId: "listQuillsPublicStatusFeed",
  summary: "Get the status RSS feed",
  description: `Returns the status page as an RSS 2.0 feed: one item per timeline update of open incidents, scheduled and running maintenance windows and recently resolved items, plus one item for a details edit made after the latest update. Newest first, at most \`limit\` items; the newest item of each open incident or window always stays. Links point to the portal pages of the web app (/portal/{workspaceId}). ${access}`,
  action: "read",
  query: z.object({
    limit: z.coerce.number().int().min(1).max(100).default(50).openapi({
      description: "Maximum number of feed items, 1 to 100",
      example: 50,
    }),
  }),
  raw: "application/rss+xml",
  response: z.string().openapi({
    description: "RSS 2.0 XML document",
  }),
  responseDescription: "The RSS document",
  errors,
  handler: async ({ db, caller, query, workspaceId }) => {
    const { segmentIds } = await openStatusPage(db, caller);
    const open = await incidentIds(
      db,
      segmentIds,
      and(
        isNull(statusIncidents.resolvedAt),
        or(
          eq(statusIncidents.kind, "incident"),
          inArray(statusIncidents.status, [
            "scheduled",
            "in_progress",
            "verifying",
          ]),
        ),
      ),
      newestFirst,
      query.limit,
    );
    const resolved = await incidentIds(
      db,
      segmentIds,
      isNotNull(statusIncidents.resolvedAt),
      [desc(statusIncidents.updatedAt), desc(statusIncidents.id)],
      query.limit,
    );
    const groups = (
      await publicIncidents(
        db,
        [...new Set([...open, ...resolved])],
        segmentIds,
      )
    ).map((item) => ({
      open: item.resolvedAt === null,
      entries: feedEntries(workspaceId, item).sort(
        (x, y) => +y.publishedAt - +x.publishedAt,
      ),
    }));
    // The newest entry of each open item stays; older entries fill the rest of the limit.
    const kept = new Set(
      groups.flatMap((g) => (g.open && g.entries[0] ? [g.entries[0]] : [])),
    );
    for (const entry of groups
      .flatMap((g) => g.entries)
      .filter((e) => !kept.has(e))
      .sort((x, y) => +y.publishedAt - +x.publishedAt)
      .slice(0, Math.max(0, query.limit - kept.size)))
      kept.add(entry);
    const [settingsRow] = await db
      .select({ name: settings.name })
      .from(settings)
      .limit(1);
    const name = settingsRow?.name || "Status";
    return rssDocument({
      title: `${name} Status`,
      description: `Incidents and maintenance for ${name}`,
      link: portalPaths.status(workspaceId),
      self: publicUrl(workspaceId, "/status/rss.xml"),
      items: [...kept].sort((x, y) => +y.publishedAt - +x.publishedAt),
    });
  },
});

export default apiRouter()
  .openapi(...page)
  .openapi(...incident)
  .openapi(...uptime)
  .openapi(...history)
  .openapi(...feed);
