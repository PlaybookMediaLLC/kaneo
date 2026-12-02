// Zod schemas of the status component routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { responseTimestamp, z } from "../../../openapi";
import { idList } from "../../feedback/schemas";
import { componentStatus } from "./shared";

export const component = z
  .object({
    id: z.string().openapi({
      description: "Component ID",
      example: "status_component_11jd3kfbf5kznwj47tan9zt24m",
    }),
    groupId: z.string().nullable().openapi({
      description: "Group the component belongs to. Null: ungrouped.",
      example: "status_group_01jd3j8fssz5awsh8vhtpre95b",
    }),
    name: z.string().openapi({
      description: "Component name shown on the status page",
      example: "API",
    }),
    description: z.string().nullable().openapi({
      description:
        "Short description shown with the component. Null when none is set.",
      example: "REST API and webhooks",
    }),
    status: componentStatus,
    position: z.number().openapi({
      description:
        "Sort position across all components, starting at 0; lower comes first",
      example: 0,
    }),
    showUptime: z.boolean().openapi({
      description:
        "Whether the public status page shows the component's 90-day uptime",
    }),
    segmentIds: z.array(z.string()).openapi({
      description:
        "Segment IDs whose members can see the component on the public page. Empty: every viewer of the page sees it.",
      example: ["segment_11jd3pq5e6eycndy0yp57rcybv"],
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the component was created, in ISO 8601 UTC",
      example: "2026-10-01T09:00:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description:
        "When the component's details or status last changed, in ISO 8601 UTC",
      example: "2026-11-18T14:32:05.000Z",
    }),
  })
  .openapi("QuillsStatusComponent");

export const params = z.object({
  componentId: flexibleToTypeIdSchema("status_component").openapi({
    description: "Component ID, as a TypeID or a UUID",
    example: "status_component_11jd3kfbf5kznwj47tan9zt24m",
  }),
});

export const fields = {
  name: z.string().trim().min(1).max(200).openapi({
    description: "Component name, 1 to 200 characters after trimming",
    example: "API",
  }),
  description: z.string().trim().max(2000).nullable().optional().openapi({
    description:
      "Short description, up to 2,000 characters. Null or an empty string clears it.",
    example: "REST API and webhooks",
  }),
  groupId: flexibleToTypeIdSchema("status_group")
    .nullable()
    .optional()
    .openapi({
      description:
        "Group to place the component in, as a TypeID or a UUID. Null: ungrouped. Absent on create: ungrouped.",
      example: "status_group_01jd3j8fssz5awsh8vhtpre95b",
    }),
  showUptime: z.boolean().optional().openapi({
    description:
      "Whether the public status page shows the component's uptime. Default true on create.",
  }),
  segmentIds: idList("segment")
    .optional()
    .openapi({
      description:
        "Segment IDs whose members can see the component on the public page, at most 50 distinct IDs. Empty: every viewer of the page sees it. Default empty on create.",
      example: ["segment_11jd3pq5e6eycndy0yp57rcybv"],
    }),
  status: componentStatus.optional().openapi({
    description:
      "Live status: `operational`, `under_maintenance`, `degraded_performance`, `partial_outage` or `major_outage`. On create it is the starting status (default `operational`) and writes no uptime history. On update a change appends to the uptime history.",
  }),
};

export const componentTree = z.object({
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
        position: z.number().openapi({
          description:
            "Sort position among groups, starting at 0; lower comes first",
          example: 0,
        }),
        collapsed: z.boolean().openapi({
          description:
            "Whether the public status page shows the group collapsed",
        }),
        components: z.array(component).openapi({
          description:
            "Live components in the group, in position order. Can be empty.",
        }),
      }),
    )
    .openapi({ description: "Every group, in position order" }),
  ungrouped: z.array(component).openapi({
    description: "Live components in no group, in position order",
  }),
});
