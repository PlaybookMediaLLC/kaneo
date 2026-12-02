// Zod schemas of the status uptime and overview routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { z } from "../../../openapi";
import { componentStatus, incident } from "./shared";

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

export const uptimeQuery = z.object({
  componentIds: z
    .string()
    .max(5000)
    .transform((value) => value.split(",").filter(Boolean))
    .pipe(z.array(flexibleToTypeIdSchema("status_component")).min(1).max(50))
    .openapi({
      type: "string",
      description: "Comma-separated component IDs (TypeIDs or UUIDs), 1 to 50",
      example:
        "status_component_11jd3kfbf5kznwj47tan9zt24m,status_component_11jd3pzx45hy43kwjrp1xpa7z3",
    }),
  windowDays: z.coerce.number().int().min(1).max(365).default(90).openapi({
    description: "Number of UTC days to cover, ending today, 1 to 365",
    example: 90,
  }),
});

export const uptimeResponse = z.object({
  series: z.array(uptimeSeries).openapi({
    description: "One series per live requested component",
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

export const summaryResponse = z.object({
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
});
