import { and, count, eq, gte, inArray, lt, sql, type SQL } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { conversations } from "../../database/quills/schema/conversation";
import { supportDailyStats } from "../../database/quills/schema/privacy";
import { slaEvents, slaPolicies } from "../../database/quills/schema/sla";
import { defineQuillsRoute } from "../framework/define-route";
import { notTestConversation } from "./conversation-model";

const CLOCKS = [
  ["firstResponse", "first_response"],
  ["nextResponse", "next_response"],
  ["resolution", "resolution"],
  ["timeToResolve", "time_to_resolve"],
] as const;
type Clock = (typeof CLOCKS)[number][0];
const DAY = 86400000;

// Test customers' records stay out of reports (database/quills/test-data.ts has the same rule).
const realConversation = sql`not exists (
  select 1 from quills."conversations" tc
  join quills."principal" tp on tp.id = tc.visitor_principal_id and tp.workspace_id = tc.workspace_id
  where tc.id = ${slaEvents.conversationId} and tp.test_owner_principal_id is not null)`;
const realTicket = sql`not exists (
  select 1 from quills."tickets" tt where tt.id = ${slaEvents.ticketId} and (
    exists (select 1 from quills."principal" tp where tp.id = tt.requester_principal_id
      and tp.workspace_id = tt.workspace_id and tp.test_owner_principal_id is not null)
    or exists (select 1 from quills."ticket_conversations" tl
      join quills."conversations" tc on tc.id = tl.conversation_id and tc.workspace_id = tl.workspace_id
      join quills."principal" tp on tp.id = tc.visitor_principal_id and tp.workspace_id = tc.workspace_id
      where tl.ticket_id = tt.id and tl.workspace_id = tt.workspace_id and tp.test_owner_principal_id is not null)))`;

const dates = {
  from: z.iso.datetime({ offset: true }).max(64).openapi({
    description:
      "Start of the date range, inclusive. ISO 8601 date-time with a UTC offset.",
    example: "2026-02-01T00:00:00Z",
  }),
  to: z.iso.datetime({ offset: true }).max(64).openapi({
    description:
      "End of the date range, exclusive. ISO 8601 date-time with a UTC offset. Must be after `from` and at most 400 days later (400 otherwise).",
    example: "2026-03-01T00:00:00Z",
  }),
};
const withinRange = (q: { from: string; to: string }) => {
  const span = Date.parse(q.to) - Date.parse(q.from);
  return span > 0 && span <= 400 * DAY;
};
const rangeMessage = "`to` must be after `from` and at most 400 days later";
const BUCKETS = 100;

const attainment = z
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

function fold(rows: { kind: string; n: number }[]) {
  const n = (kind: string) =>
    rows.filter((r) => r.kind === kind).reduce((s, r) => s + r.n, 0);
  return Object.fromEntries(
    CLOCKS.map(([key, prefix]) => {
      const met = n(`${prefix}_met`);
      const breached = n(`${prefix}_breached`);
      return [
        key,
        { met, breached, rate: met + breached ? met / (met + breached) : null },
      ];
    }),
  ) as Record<Clock, z.input<typeof attainment>>;
}

const reporting = defineQuillsRoute({
  method: "get",
  path: "/support/reporting",
  operationId: "getQuillsSupportReporting",
  summary: "Get SLA reporting for a date range",
  description:
    "Returns SLA reporting for the SLA events in `[from, to)`, a range of at most 400 days: attainment per clock overall and per policy, breaches by UTC day of week and hour, and how late missed clocks settled. Test customers' conversations and tickets are left out. The overall `sla` totals also add the archived daily totals kept after old conversations and SLA events are purged, for every UTC day the range touches; the other parts count stored events only. Requires the `read` permission.",
  action: "read",
  query: z.object(dates).refine(withinRange, rangeMessage),
  response: z.object({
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
            description:
              "ISO day of week in UTC, from 1 (Monday) to 7 (Sunday).",
            example: 1,
          }),
          hour: z.number().openapi({
            description: "Hour of day in UTC, from 0 to 23.",
            example: 14,
          }),
          count: z.number().openapi({
            description:
              "Number of breaches in this hour, all clocks together.",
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
      description:
        "How late clocks that missed their target settled, per clock.",
    }),
  }),
  responseDescription:
    "SLA attainment, per policy, by hour and time after a miss",
  handler: async ({ db, query }) => {
    const range = and(
      gte(slaEvents.at, new Date(query.from)),
      lt(slaEvents.at, new Date(query.to)),
      realConversation,
      realTicket,
    );
    const liveTotals = await db
      .select({ kind: slaEvents.kind, n: count() })
      .from(slaEvents)
      .where(range)
      .groupBy(slaEvents.kind);
    const fromDay = new Date(query.from).toISOString().slice(0, 10);
    const toDay = new Date(Date.parse(query.to) - 1).toISOString().slice(0, 10);
    const [archived] = await db
      .select({
        firstResponseMet: sql<number>`coalesce(sum(${supportDailyStats.slaFirstResponseMet}), 0)::int`,
        firstResponseBreached: sql<number>`coalesce(sum(${supportDailyStats.slaFirstResponseBreached}), 0)::int`,
        nextResponseMet: sql<number>`coalesce(sum(${supportDailyStats.slaNextResponseMet}), 0)::int`,
        nextResponseBreached: sql<number>`coalesce(sum(${supportDailyStats.slaNextResponseBreached}), 0)::int`,
        resolutionMet: sql<number>`coalesce(sum(${supportDailyStats.slaResolutionMet}), 0)::int`,
        resolutionBreached: sql<number>`coalesce(sum(${supportDailyStats.slaResolutionBreached}), 0)::int`,
        timeToResolveMet: sql<number>`coalesce(sum(${supportDailyStats.slaTimeToResolveMet}), 0)::int`,
        timeToResolveBreached: sql<number>`coalesce(sum(${supportDailyStats.slaTimeToResolveBreached}), 0)::int`,
      })
      .from(supportDailyStats)
      .where(
        and(
          gte(supportDailyStats.day, fromDay),
          sql`${supportDailyStats.day} <= ${toDay}`,
        ),
      );
    const totals = [
      ...liveTotals,
      ...(archived
        ? [
            { kind: "first_response_met", n: archived.firstResponseMet },
            {
              kind: "first_response_breached",
              n: archived.firstResponseBreached,
            },
            { kind: "next_response_met", n: archived.nextResponseMet },
            {
              kind: "next_response_breached",
              n: archived.nextResponseBreached,
            },
            { kind: "resolution_met", n: archived.resolutionMet },
            { kind: "resolution_breached", n: archived.resolutionBreached },
            { kind: "time_to_resolve_met", n: archived.timeToResolveMet },
            {
              kind: "time_to_resolve_breached",
              n: archived.timeToResolveBreached,
            },
          ]
        : []),
    ];
    const perPolicy = await db
      .select({
        policyId: slaEvents.policyId,
        policyName: slaPolicies.name,
        kind: slaEvents.kind,
        n: count(),
      })
      .from(slaEvents)
      .innerJoin(slaPolicies, eq(slaPolicies.id, slaEvents.policyId))
      .where(range)
      .groupBy(slaEvents.policyId, slaPolicies.name, slaEvents.kind)
      .orderBy(slaPolicies.name);
    const dow = sql<number>`extract(isodow from (${slaEvents.at} at time zone 'UTC'))::int`;
    const hour = sql<number>`extract(hour from (${slaEvents.at} at time zone 'UTC'))::int`;
    const breaches = await db
      .select({ dow, hour, kind: slaEvents.kind, n: count() })
      .from(slaEvents)
      .where(
        and(
          range,
          inArray(
            slaEvents.kind,
            CLOCKS.map(([, p]) => `${p}_breached`),
          ),
        ),
      )
      .groupBy(dow, hour, slaEvents.kind);
    const late = await db
      .select({
        kind: slaEvents.kind,
        n: count(),
        avg: sql<
          number | null
        >`avg((${slaEvents.meta}->>'overdueSecs')::numeric)::float`,
      })
      .from(slaEvents)
      .where(
        and(
          range,
          inArray(
            slaEvents.kind,
            CLOCKS.map(([, p]) => `${p}_settled_after_breach`),
          ),
        ),
      )
      .groupBy(slaEvents.kind);

    const policies = new Map<
      string,
      { policyId: string; policyName: string; rows: typeof perPolicy }
    >();
    for (const row of perPolicy) {
      const entry = policies.get(row.policyId) ?? {
        policyId: row.policyId,
        policyName: row.policyName,
        rows: [],
      };
      entry.rows.push(row);
      policies.set(row.policyId, entry);
    }
    const cells = new Map<
      string,
      {
        dow: number;
        hour: number;
        count: number;
        byClock: Record<Clock, number>;
      }
    >();
    for (const row of breaches) {
      const key = `${row.dow}:${row.hour}`;
      const cell = cells.get(key) ?? {
        dow: row.dow,
        hour: row.hour,
        count: 0,
        byClock: {
          firstResponse: 0,
          nextResponse: 0,
          resolution: 0,
          timeToResolve: 0,
        },
      };
      cell.count += row.n;
      const clock = CLOCKS.find(([, p]) => row.kind === `${p}_breached`);
      if (clock) cell.byClock[clock[0]] += row.n;
      cells.set(key, cell);
    }
    return {
      sla: fold(totals),
      slaByPolicy: [...policies.values()].map(({ rows, ...p }) => ({
        ...p,
        ...fold(rows),
      })),
      slaHeatmap: [...cells.values()].sort(
        (a, b) => a.dow - b.dow || a.hour - b.hour,
      ),
      slaTimeAfterMiss: Object.fromEntries(
        CLOCKS.map(([key, prefix]) => {
          const row = late.find(
            (r) => r.kind === `${prefix}_settled_after_breach`,
          );
          return [
            key,
            { count: row?.n ?? 0, avgOverdueSecs: row?.avg ?? null },
          ];
        }),
      ) as Record<Clock, { count: number; avgOverdueSecs: number | null }>,
    };
  },
});

const breakdown = defineQuillsRoute({
  method: "get",
  path: "/support/reporting/attribute-breakdown",
  operationId: "attributeQuillsBreakdown",
  summary: "Count conversations per value of one attribute",
  description:
    "Counts the conversations created in `[from, to)`, a range of at most 400 days, per stored value of one custom attribute, excluding test customers' conversations. The key needn't have a definition, so imported keys work too. A list value (multi-select) counts the conversation once for each member. Null and empty values count as unset. `values` holds the 100 most frequent values, most frequent first and then by value; `truncated` is true when more exist. Select values are option IDs, not labels. Requires the `read` permission.",
  action: "read",
  query: z
    .object({
      ...dates,
      key: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[a-z0-9_.-]+$/)
        .openapi({
          description:
            "Custom attribute key to break down, 1 to 64 lowercase letters, digits, `_`, `.` or `-`.",
          example: "plan_tier",
        }),
    })
    .refine(withinRange, rangeMessage),
  response: z.object({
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
  }),
  responseDescription: "Conversation counts per attribute value",
  handler: async ({ db, query }) => {
    // The filter runs before the counts: this workspace (RLS), the window, no test conversations.
    const scope = and(
      gte(conversations.createdAt, new Date(query.from)),
      lt(conversations.createdAt, new Date(query.to)),
      notTestConversation,
    );
    const raw = sql`(${conversations.customAttributes} -> ${query.key})`;
    // A teammate or AI value is an envelope { v, src, at }; an imported value can be bare.
    const value = sql`(case when jsonb_typeof(${raw}) = 'object' and ${raw} ? 'v' then ${raw} -> 'v' else ${raw} end)`;
    // The values a conversation counts for: each member of an array, else the value itself.
    // null and "" count for none; a conversation with no counted value is unset.
    const members = (v: SQL) =>
      sql`jsonb_array_elements(case when jsonb_typeof(${v}) = 'array' then ${v} else jsonb_build_array(${v}) end) member`;
    const counted = sql`jsonb_typeof(member) <> 'null' and member <> '""'::jsonb`;
    const [unset] = await db
      .select({ n: count() })
      .from(conversations)
      .where(
        and(
          scope,
          sql`not exists (select 1 from ${members(value)} where ${counted})`,
        ),
      );
    const { rows } = await db.execute<{ value: string; count: number }>(sql`
      select member #>> '{}' as value, count(distinct picked.id)::int as count
      from (select ${conversations.id} as id, ${value} as v from ${conversations} where ${scope}) picked,
        ${members(sql`picked.v`)}
      where ${counted}
      group by 1
      order by 2 desc, 1
      limit ${BUCKETS + 1}`);
    return {
      unset: unset?.n ?? 0,
      values: rows.slice(0, BUCKETS),
      truncated: rows.length > BUCKETS,
    };
  },
});

/** Teammate support reporting. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...reporting)
  .openapi(...breakdown);
