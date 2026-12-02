// Zod schemas of the status subscriber list and export routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  nullableResponseTimestamp,
  responseTimestamp,
  z,
} from "../../../openapi";

/** Fields that the list and the export share. */
const shared = {
  displayName: z.string().nullable().openapi({
    description: "Subscriber's display name. Null when none is set.",
    example: "Ada Park",
  }),
  email: z.string().nullable().openapi({
    description: "Subscriber's email address. Null when the person has none.",
    example: "ada.park@example.com",
  }),
  scope: z.enum(["page", "components"]).openapi({
    description:
      "What the subscription covers. `page`: the whole status page. `components`: only the components in `componentIds`.",
  }),
  source: z.enum(["self_serve", "auto", "admin", "csv_import"]).openapi({
    description:
      "How the subscription was created. `self_serve`: the person subscribed on the status page. `auto`: added automatically, not by the person or a teammate. `admin`: a teammate added the person by email. `csv_import`: a teammate imported the person's email.",
  }),
  unsubscribedAt: nullableResponseTimestamp.openapi({
    description:
      "When the person opted out, in ISO 8601 UTC. Null while subscribed.",
    example: "2026-11-25T08:12:44.000Z",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the subscription was created, in ISO 8601 UTC",
    example: "2026-10-14T17:03:21.000Z",
  }),
};

const subscriber = z.object({
  id: z.string().openapi({
    description: "Subscription ID",
    example: "status_sub_11jd33c4dwa7n36096q14dr9gp",
  }),
  principalId: z.string().openapi({
    description: "Principal ID of the subscribed person",
    example: "principal_01jd3gqapenecfseczp11hygcp",
  }),
  displayName: shared.displayName,
  email: shared.email,
  scope: shared.scope,
  componentIds: z.array(z.string()).openapi({
    description:
      "Component IDs the person follows when `scope` is `components`. Empty for `page`.",
    example: ["status_component_11jd3kfbf5kznwj47tan9zt24m"],
  }),
  source: shared.source,
  unsubscribedAt: shared.unsubscribedAt,
  createdAt: shared.createdAt,
});

export const subscriberListQuery = z.object({
  search: z.string().trim().min(1).max(200).optional().openapi({
    description:
      "Text to find in the subscriber's display name or email, case-insensitive",
    example: "example.com",
  }),
  cursor: flexibleToTypeIdSchema("status_sub").optional().openapi({
    description:
      "The previous page's `nextCursor`: returns the subscriptions that follow it in newest-first order. An unknown cursor returns no rows. Absent: the first page.",
    example: "status_sub_11jd33c4dwa7n36096q14dr9gp",
  }),
  limit: z.coerce.number().int().min(1).max(100).default(20).openapi({
    description: "Maximum number of subscribers to return, 1 to 100",
    example: 20,
  }),
});

export const subscriberListResponse = z.object({
  subscribers: z.array(subscriber).openapi({
    description: "The page of subscriptions",
  }),
  nextCursor: z.string().nullable().openapi({
    description:
      "Cursor for the next page: the ID of the last subscription on this page. Null on the last page.",
    example: "status_sub_11jd33c4dwa7n36096q14dr9gp",
  }),
  hasMore: z.boolean().openapi({
    description: "Whether more subscriptions follow this page",
  }),
  counts: z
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
    })
    .openapi({
      description: "Counts over every subscription, ignoring `search`",
    }),
});

export const subscriberExportResponse = z.object({
  subscribers: z
    .array(
      z.object({
        displayName: shared.displayName,
        email: shared.email,
        scope: shared.scope,
        componentCount: z.number().openapi({
          description:
            "Number of components followed when `scope` is `components`; 0 for `page`",
          example: 2,
        }),
        source: shared.source,
        unsubscribedAt: shared.unsubscribedAt,
        createdAt: shared.createdAt,
      }),
    )
    .openapi({ description: "Every subscription, newest first" }),
});
