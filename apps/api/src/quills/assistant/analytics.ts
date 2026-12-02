import { and, count, gte, inArray, isNotNull, lt, sql, sum } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { aiUsageLog } from "../../database/quills/schema/ai-usage-log";
import { assistantInvolvements } from "../../database/quills/schema/assistant";
import { assistantEvents } from "../../database/quills/schema/assistant-events";
import {
  ASSISTANT_PENDING_ACTION_STATUSES,
  assistantPendingActions,
} from "../../database/quills/schema/assistant-pending-actions";
import { assistantToolCalls } from "../../database/quills/schema/assistant-tool-calls";
import { defineQuillsRoute } from "../framework/define-route";

// Assistant reports over a date range of at most 366 days. Aggregates only; no row content.

const range = z.object({
  from: z.iso.date().openapi({
    description:
      "First day of the report range, as an ISO 8601 date (UTC). The range covers 1 to 366 days.",
    example: "2026-11-01",
  }),
  to: z.iso.date().openapi({
    description:
      "Last day of the report range, inclusive, as an ISO 8601 date (UTC). Must not be before `from`.",
    example: "2026-11-30",
  }),
});
const window = ({ from, to }: z.output<typeof range>) => {
  const start = new Date(`${from}T00:00:00Z`);
  // `to` is inclusive.
  const end = new Date(new Date(`${to}T00:00:00Z`).getTime() + 86400000);
  const days = (end.getTime() - start.getTime()) / 86400000;
  if (days < 1 || days > 366)
    throw new HTTPException(400, {
      message: "Choose a range of 1 to 366 days, `from` before `to`",
    });
  return { start, end };
};
const tally = <K extends string>(
  keys: readonly K[],
  rows: { key: string; n: number }[],
) =>
  Object.fromEntries(
    keys.map((key) => [key, rows.find((row) => row.key === key)?.n ?? 0]),
  ) as Record<K, number>;

const INVOLVEMENT = [
  "active",
  "handed_off",
  "resolved_confirmed",
  "resolved_assumed",
  "abandoned",
] as const;
const INVOLVEMENT_DESCRIPTIONS: Record<(typeof INVOLVEMENT)[number], string> = {
  active: "Involvements where the customer agent is still answering",
  handed_off: "Involvements that the customer agent handed to a teammate",
  resolved_confirmed:
    "Involvements that the customer explicitly confirmed as resolved",
  resolved_assumed:
    "Involvements resolved because the customer went quiet after a real answer",
  abandoned: "Involvements that ended without a resolution or a hand-off",
};
const performance = defineQuillsRoute({
  method: "get",
  path: "/assistant/analytics/performance",
  operationId: "getQuillsQuinnPerformance",
  summary: "Get the customer agent's involvement and resolution counts",
  description:
    "Counts the customer agent's involvements (one per conversation it engaged) created in the date range, by status, with confirmed resolutions separated from resolutions assumed after customer silence, and the involvements that the customer reopened after a resolution. Also counts the assistant tool calls that succeeded in the range. Aggregates only; no conversation content. Requires the `read` permission. Answers 400 when the range is shorter than 1 day, longer than 366 days, or `from` is after `to`.",
  action: "read",
  query: range,
  response: z.object({
    involvements: z.number().openapi({
      description: "Number of involvements created in the range",
      example: 240,
    }),
    byStatus: z
      .object(
        Object.fromEntries(
          INVOLVEMENT.map((key) => [
            key,
            z.number().openapi({ description: INVOLVEMENT_DESCRIPTIONS[key] }),
          ]),
        ) as Record<(typeof INVOLVEMENT)[number], z.ZodNumber>,
      )
      .openapi({
        description:
          "Involvements created in the range, counted by their current status. Every status is present, with 0 when none match.",
      }),
    resolutionRate: z.number().openapi({
      description:
        "Confirmed plus assumed resolutions divided by involvements, from 0 to 1. 0 when there are no involvements.",
      example: 0.62,
    }),
    confirmedResolutions: z.number().openapi({
      description: "Involvements in `resolved_confirmed` status",
      example: 96,
    }),
    assumedResolutions: z.number().openapi({
      description: "Involvements in `resolved_assumed` status",
      example: 53,
    }),
    reopenedAfterResolution: z.number().openapi({
      description:
        "Involvements created in the range where the customer replied again after an assistant resolution",
      example: 7,
    }),
    confirmedResolutionRate: z.number().openapi({
      description:
        "Confirmed resolutions divided by involvements, from 0 to 1. 0 when there are no involvements.",
      example: 0.4,
    }),
    assumedResolutionRate: z.number().openapi({
      description:
        "Assumed resolutions divided by involvements, from 0 to 1. 0 when there are no involvements.",
      example: 0.22,
    }),
    succeededToolCalls: z.number().openapi({
      description:
        "Assistant tool calls created in the range that finished in `succeeded` status",
      example: 412,
    }),
  }),
  responseDescription: "Involvement and resolution counts for the range",
  handler: async ({ db, query }) => {
    const { start, end } = window(query);
    const rows = await db
      .select({ key: assistantInvolvements.status, n: count() })
      .from(assistantInvolvements)
      .where(
        and(
          gte(assistantInvolvements.createdAt, start),
          lt(assistantInvolvements.createdAt, end),
        ),
      )
      .groupBy(assistantInvolvements.status);
    const byStatus = tally(INVOLVEMENT, rows);
    const involvements = rows.reduce((total, row) => total + row.n, 0);
    const reopenedAfterResolution = await db.$count(
      assistantInvolvements,
      and(
        isNotNull(assistantInvolvements.reopenedAfterResolutionAt),
        gte(assistantInvolvements.createdAt, start),
        lt(assistantInvolvements.createdAt, end),
      ),
    );
    const succeededToolCalls = await db.$count(
      assistantToolCalls,
      and(
        sql`${assistantToolCalls.status} = 'succeeded'`,
        gte(assistantToolCalls.createdAt, start),
        lt(assistantToolCalls.createdAt, end),
      ),
    );
    const confirmedResolutions = byStatus.resolved_confirmed;
    const assumedResolutions = byStatus.resolved_assumed;
    return {
      involvements,
      byStatus,
      resolutionRate: involvements
        ? (confirmedResolutions + assumedResolutions) / involvements
        : 0,
      confirmedResolutions,
      assumedResolutions,
      reopenedAfterResolution,
      confirmedResolutionRate: involvements
        ? confirmedResolutions / involvements
        : 0,
      assumedResolutionRate: involvements
        ? assumedResolutions / involvements
        : 0,
      succeededToolCalls,
    };
  },
});

const TOOL_STATUSES = [
  "started",
  "succeeded",
  "failed",
  "denied",
  "skipped_duplicate",
] as const;
const toolMetrics = defineQuillsRoute({
  method: "get",
  path: "/assistant/analytics/tools",
  operationId: "getQuillsQuinnToolMetrics",
  summary: "Get the assistant's tool calls by tool and status",
  description:
    "Counts the assistant tool calls created in the date range, grouped by tool, with succeeded, failed and denied counts and the average latency. Sorted by total calls, most used first, and limited to 100 tools. Requires the `read` permission. Answers 400 when the range is shorter than 1 day, longer than 366 days, or `from` is after `to`.",
  action: "read",
  query: range,
  response: z.object({
    items: z
      .array(
        z.object({
          toolName: z.string().openapi({
            description: "Name of the assistant tool",
            example: "search_knowledge",
          }),
          total: z.number().openapi({
            description:
              "All calls of this tool in the range, in any status, including started, denied and skipped duplicate calls",
            example: 180,
          }),
          succeeded: z.number().openapi({
            description: "Calls that finished successfully",
            example: 171,
          }),
          failed: z.number().openapi({
            description: "Calls that ran and failed",
            example: 4,
          }),
          denied: z.number().openapi({
            description: "Calls that were refused and never ran",
            example: 5,
          }),
          averageLatencyMs: z.number().nullable().openapi({
            description:
              "Average call latency in milliseconds, rounded to an integer. Null when no call recorded a latency.",
            example: 640,
          }),
        }),
      )
      .openapi({
        description:
          "One entry per tool called in the range, most calls first, at most 100",
      }),
  }),
  responseDescription: "One entry per tool, most used first",
  handler: async ({ db, query }) => {
    const { start, end } = window(query);
    const status = (value: (typeof TOOL_STATUSES)[number]) =>
      sql<number>`count(*) FILTER (WHERE ${assistantToolCalls.status} = ${value})::int`;
    const rows = await db
      .select({
        toolName: assistantToolCalls.toolName,
        total: sql<number>`count(*)::int`,
        succeeded: status("succeeded"),
        failed: status("failed"),
        denied: status("denied"),
        averageLatencyMs: sql<
          number | null
        >`round(avg(${assistantToolCalls.latencyMs}))::int`,
      })
      .from(assistantToolCalls)
      .where(
        and(
          gte(assistantToolCalls.createdAt, start),
          lt(assistantToolCalls.createdAt, end),
        ),
      )
      .groupBy(assistantToolCalls.toolName)
      .orderBy(sql`count(*) DESC`)
      .limit(100);
    return { items: rows };
  },
});

const COPILOT_STEPS = [
  "copilot",
  "copilot_transform",
  "conversation_summary",
  "ticket_summary",
] as const;
const COPILOT_EVENTS = [
  "answer_inserted",
  "transform_inserted",
  "summary_inserted",
  "feedback",
] as const;
const COPILOT_EVENT_TEXT: Record<(typeof COPILOT_EVENTS)[number], string> = {
  answer_inserted: "Copilot answers that a teammate inserted",
  transform_inserted: "Copilot rewrites that a teammate inserted",
  summary_inserted: "Copilot summaries that a teammate inserted",
  feedback: "Ratings that teammates gave copilot output",
};
const ACTION_STATUSES = ASSISTANT_PENDING_ACTION_STATUSES;
const copilot = defineQuillsRoute({
  method: "get",
  path: "/assistant/analytics/copilot",
  operationId: "getQuillsCopilotUsageMetrics",
  summary: "Get copilot usage, outcomes and the proposed-action funnel",
  description:
    "Reports teammate copilot usage in the date range: AI calls and tokens per copilot step, how often teammates inserted copilot output or rated it, and the proposed assistant actions by current status (counted by proposal time). Requires the `read` permission. Answers 400 when the range is shorter than 1 day, longer than 366 days, or `from` is after `to`.",
  action: "read",
  query: range,
  response: z.object({
    calls: z
      .array(
        z.object({
          step: z.string().openapi({
            description:
              "Copilot step: `copilot` (answers), `copilot_transform` (rewrites), `conversation_summary` or `ticket_summary`",
            example: "copilot",
          }),
          calls: z.number().openapi({
            description: "AI calls made for this step in the range",
            example: 320,
          }),
          failed: z.number().openapi({
            description: "Calls that did not finish with success",
            example: 3,
          }),
          totalTokens: z.number().openapi({
            description: "Input plus output tokens used by these calls",
            example: 812400,
          }),
        }),
      )
      .openapi({
        description:
          "One entry per copilot step that made at least one AI call in the range",
      }),
    events: z
      .object(
        Object.fromEntries(
          COPILOT_EVENTS.map((key) => [
            key,
            z.number().openapi({
              description: COPILOT_EVENT_TEXT[key],
              example: 42,
            }),
          ]),
        ) as Record<(typeof COPILOT_EVENTS)[number], z.ZodNumber>,
      )
      .openapi({
        description:
          "Teammate outcomes in the range, from the copilot event log: `answer_inserted`, `transform_inserted` and `summary_inserted` count copilot output that a teammate inserted; `feedback` counts ratings of copilot output. Every key is present, with 0 when none match.",
      }),
    actions: z
      .object(
        Object.fromEntries(
          ACTION_STATUSES.map((key) => [
            key,
            z.number().openapi({
              description: `Actions proposed in the range whose status is now \`${key}\``,
              example: 7,
            }),
          ]),
        ) as Record<(typeof ACTION_STATUSES)[number], z.ZodNumber>,
      )
      .openapi({
        description:
          "Assistant actions proposed in the range, by current status: `proposed` (awaiting a decision), `approved`, `rejected`, `expired`, `executed` or `failed`. Every status is present, with 0 when none match.",
      }),
  }),
  responseDescription: "Copilot usage counts for the range",
  handler: async ({ db, query }) => {
    const { start, end } = window(query);
    const calls = await db
      .select({
        step: aiUsageLog.pipelineStep,
        calls: sql<number>`count(*)::int`,
        failed: sql<number>`count(*) FILTER (WHERE ${aiUsageLog.status} <> 'success')::int`,
        totalTokens: sql<number>`coalesce(${sum(aiUsageLog.totalTokens)}, 0)::int`,
      })
      .from(aiUsageLog)
      .where(
        and(
          inArray(aiUsageLog.pipelineStep, [...COPILOT_STEPS]),
          gte(aiUsageLog.createdAt, start),
          lt(aiUsageLog.createdAt, end),
        ),
      )
      .groupBy(aiUsageLog.pipelineStep);
    const events = await db
      .select({ key: assistantEvents.eventType, n: count() })
      .from(assistantEvents)
      .where(
        and(
          inArray(assistantEvents.eventType, [...COPILOT_EVENTS]),
          gte(assistantEvents.createdAt, start),
          lt(assistantEvents.createdAt, end),
        ),
      )
      .groupBy(assistantEvents.eventType);
    const actions = await db
      .select({ key: assistantPendingActions.status, n: count() })
      .from(assistantPendingActions)
      .where(
        and(
          gte(assistantPendingActions.proposedAt, start),
          lt(assistantPendingActions.proposedAt, end),
        ),
      )
      .groupBy(assistantPendingActions.status);
    return {
      calls,
      events: tally(COPILOT_EVENTS, events),
      actions: tally(ACTION_STATUSES, actions),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...performance)
  .openapi(...toolMetrics)
  .openapi(...copilot);
