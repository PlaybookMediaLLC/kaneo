// Status enums and the incident schema that the status routes share.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  nullableResponseTimestamp,
  responseTimestamp,
  z,
} from "../../../openapi";
import type { StatusComponentStatus } from "../../../database/quills/schema/status";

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
