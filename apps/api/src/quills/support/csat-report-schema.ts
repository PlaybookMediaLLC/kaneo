// Route-module helper: framework/boundaries.test.ts applies the same import restrictions as ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { responseTimestamp, z } from "../../openapi";
import { listFilters } from "./conversation-list";
import { reportDates, withinRange, rangeMessage } from "./report-dates";

const filters = z.object({
  ...reportDates,
  teamId: flexibleToTypeIdSchema("team")
    .or(z.literal("unassigned"))
    .optional()
    .openapi({
      description:
        "Team at first rating, or the current team while unanswered. Use unassigned to select no team.",
      example: "unassigned",
    }),
  agentPrincipalId: flexibleToTypeIdSchema("principal")
    .or(z.literal("unassigned"))
    .optional()
    .openapi({
      description:
        "Teammate at first rating, or the current teammate while unanswered. Use unassigned to select no teammate.",
      example: "principal_01m8rxy505fewvz41crbgqs67r",
    }),
  tagId: listFilters.shape.tagId,
  channel: listFilters.shape.channel,
});
export const reportQuery = filters.refine(withinRange, rangeMessage);
export const responseQuery = filters
  .extend({
    rating: z
      .enum(["1", "2", "3", "4", "5"])
      .optional()
      .openapi({ description: "Return this rating only.", example: "5" }),
    withComment: z.enum(["true", "false"]).optional().openapi({
      description: "Filter by whether a nonblank comment was recorded.",
      example: "true",
    }),
    cursor: listFilters.shape.cursor,
    limit: listFilters.shape.limit,
  })
  .refine(withinRange, rangeMessage);
export type CsatFilters = z.output<typeof reportQuery>;
export type CsatResponseFilters = z.output<typeof responseQuery>;

const total = z
  .number()
  .int()
  .nonnegative()
  .openapi({ description: "Number of matching conversations.", example: 10 });
const rate = z.number().min(0).max(1).nullable().openapi({
  description: "Fraction of the cohort, or null when the denominator is zero.",
  example: 0.5,
});
const score = z
  .number()
  .int()
  .min(1)
  .max(5)
  .openapi({ description: "Customer rating from one to five.", example: 4 });
const metrics = {
  ratings: total,
  average: z.number().nullable().openapi({
    description: "Mean rating, or null when no ratings match.",
    example: 3.2,
  }),
  positiveRate: rate,
};
const identity = z.object({
  id: z.string().openapi({
    description: "Identifier of the breakdown value.",
    example: "email",
  }),
  name: z
    .string()
    .openapi({ description: "Display name.", example: "Support" }),
});
const breakdown = z
  .array(identity.extend(metrics))
  .openapi({ description: "Up to 50 groups in descending rating volume." });
export const reportSchema = z.object({
  summary: z.object({
    ...metrics,
    negativeRate: rate,
    requested: total,
    responseRate: rate,
  }),
  distribution: z
    .array(z.object({ rating: score, count: total }))
    .openapi({ description: "Counts for each of the five possible scores." }),
  byAgent: breakdown,
  byTeam: breakdown,
  byChannel: breakdown,
  byTag: breakdown,
  truncated: z.boolean().openapi({
    description: "One or more breakdowns have additional groups.",
    example: false,
  }),
  weekly: z
    .array(
      z.object({
        week: z.string().openapi({
          description: "Monday of the UTC week.",
          example: "2026-03-02",
        }),
        ...metrics,
      }),
    )
    .openapi({ description: "Weeks with at least one rating, oldest first." }),
});
export const responsesSchema = z.object({
  items: z
    .array(
      z.object({
        conversationId: z.string().openapi({
          description: "ID of the rated conversation.",
          example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
        }),
        rating: score,
        comment: z.string().nullable().openapi({
          description: "Optional customer comment.",
          example: "Thanks for helping.",
        }),
        submittedAt: responseTimestamp.openapi({
          description: "Time of the first rating.",
          example: "2026-03-01T20:00:00.000Z",
        }),
        channel: z.string().openapi({
          description: "Current conversation channel.",
          example: "email",
        }),
        subject: z.string().nullable().openapi({
          description: "Conversation subject.",
          example: "Billing question",
        }),
        visitorName: z
          .string()
          .nullable()
          .openapi({ description: "Visitor display name.", example: "Ada" }),
        agent: identity.nullable(),
        team: identity.nullable(),
      }),
    )
    .openapi({
      description: "Matching responses in descending submission order.",
    }),
  nextCursor: z.string().nullable().openapi({
    description: "Last conversation ID for the next page, or null at the end.",
    example: null,
  }),
});
