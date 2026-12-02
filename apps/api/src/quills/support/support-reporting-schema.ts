// Response schemas of the support reporting routes, with their OpenAPI descriptions and examples.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { z } from "../../openapi";

export const attainment = z
  .object({
    met: z.number().openapi({
      description: "Number of clocks that settled within their target.",
      example: 182,
    }),
    breached: z.number().openapi({
      description: "Number of clocks that missed their target.",
      example: 14,
    }),
    rate: z.number().nullable().openapi({
      description:
        "Share of clocks that met their target, `met / (met + breached)`, from 0 to 1. Null when there are none.",
      example: 0.9286,
    }),
  })
  .openapi({ description: "SLA attainment of one clock." });
const clocks = <T extends z.ZodType>(item: T) =>
  z.object({
    firstResponse: item.openapi({
      description:
        "First response clock: the team's first reply on a conversation.",
    }),
    nextResponse: item.openapi({
      description:
        "Next response clock: the team's next reply after the customer writes again.",
    }),
    resolution: item.openapi({
      description: "Time to close clock: closing a conversation.",
    }),
    timeToResolve: item.openapi({
      description:
        "Time to resolve clock: a ticket reaching a status in the `closed` category.",
    }),
  });
export const reportingResponse = z.object({
  sla: clocks(attainment).openapi({
    description:
      "Attainment per clock across every policy, archived daily totals included.",
  }),
  slaByPolicy: z
    .array(
      clocks(attainment).extend({
        policyId: z.string().openapi({
          description: "SLA policy ID (TypeID).",
          example: "sla_policy_01m8rzdgxqecrb412e62t6hg24",
        }),
        policyName: z.string().openapi({
          description: "SLA policy name.",
          example: "Priority support",
        }),
      }),
    )
    .openapi({
      description:
        "Attainment per clock for each policy with events in the range, ordered by policy name.",
    }),
  slaHeatmap: z
    .array(
      z.object({
        dow: z.number().openapi({
          description: "ISO day of week in UTC, from 1 (Monday) to 7 (Sunday).",
          example: 1,
        }),
        hour: z.number().openapi({
          description: "Hour of day in UTC, from 0 to 23.",
          example: 14,
        }),
        count: z.number().openapi({
          description: "Number of breaches in this hour, all clocks together.",
          example: 3,
        }),
        byClock: clocks(z.number()).openapi({
          description: "Number of breaches in this hour per clock.",
        }),
      }),
    )
    .openapi({
      description:
        "Breaches by UTC day of week and hour, ordered by day then hour. Hours with no breach are left out.",
    }),
  slaTimeAfterMiss: clocks(
    z
      .object({
        count: z.number().openapi({
          description:
            "Number of clocks that settled after missing their target.",
          example: 9,
        }),
        avgOverdueSecs: z.number().nullable().openapi({
          description:
            "Average time past the target when they settled, in seconds. Null when there are none.",
          example: 5400,
        }),
      })
      .openapi({ description: "How late missed clocks settled." }),
  ).openapi({
    description: "How late clocks that missed their target settled, per clock.",
  }),
});
export const breakdownResponse = z.object({
  unset: z.number().openapi({
    description:
      "Number of conversations in the range with no value for the key (missing, null, empty string or empty list).",
    example: 41,
  }),
  values: z
    .array(
      z.object({
        value: z.string().openapi({
          description:
            "Stored value as text: a string, a number, `true`/`false`, or an option ID for select attributes.",
          example: "opt_3f6c2a9e-8b1d-4f7a-9c2e-5d4b7a1e0f93",
        }),
        count: z.number().openapi({
          description: "Number of conversations with this value.",
          example: 87,
        }),
      }),
    )
    .openapi({
      description:
        "Up to 100 most frequent values, most frequent first, then by value.",
    }),
  truncated: z.boolean().openapi({
    description: "Whether more values exist beyond the 100 returned.",
    example: false,
  }),
});
