import { and, eq, gt, inArray, isNotNull, sql } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { kvStore } from "../../database/quills/schema/kv";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { readSettingsKey } from "../feedback/settings-json";
import { requireSurface } from "./customer/model";
import { computeOfficeHoursStatus } from "./office-hours-calc";
import { getWaitTimeEstimate } from "./wait-estimate";

// Team availability for customers: the office hours, and live agent presence (RFC 0001 decision D8).
// A teammate's open inbox sends a heartbeat. Each heartbeat keeps one kv_store row per teammate for
// 90 seconds, like the typing markers. The kv sweeper removes expired rows.

const PRESENCE = "support:presence:";
const PRESENCE_TTL_SECONDS = 90;

/**
 * True while a teammate has a live heartbeat and has not set themselves away
 * (setQuillsAgentAvailability). Workspace RLS keeps every row in the caller's workspace.
 * The widget polls this, so both reads use an index: the teammates by (workspace_id,
 * kaneo_user_id), then their own keys by the kv_store primary key. A LIKE on the key prefix
 * would scan every widget session, because the key column does not use the C collation.
 */
export async function agentsOnline(db: Database) {
  const teammates = await db
    .select({ id: principal.id })
    .from(principal)
    .where(
      and(
        isNotNull(principal.kaneoUserId),
        eq(principal.chatAvailability, "online"),
      ),
    );
  if (!teammates.length) return false;
  const [live] = await db
    .select({ key: kvStore.key })
    .from(kvStore)
    .where(
      and(
        eq(kvStore.workspaceKey, "_"),
        inArray(
          kvStore.key,
          teammates.map((teammate) => `${PRESENCE}${teammate.id}`),
        ),
        gt(kvStore.expiresAt, sql`now()`),
      ),
    )
    .limit(1);
  return Boolean(live);
}

/**
 * Whether the stored office hours (support/support-settings.ts) are open at `now`. Off, unset or
 * a value that its own schema refuses reads as open, as the settings read does. An interval whose
 * end is before its start runs past midnight.
 */
export function withinOfficeHours(stored: unknown, now: Date) {
  return computeOfficeHoursStatus(stored, now).withinOfficeHours;
}

/** The team's availability and honest wait-time estimate, as the widget and the portal show it (#333). */
export const presenceSchema = z
  .object({
    agentsOnline: z.boolean().openapi({
      description:
        "Whether at least one teammate is online: one who sent an inbox heartbeat in the last 90 seconds and hasn't set their chat availability to away.",
      example: true,
    }),
    withinOfficeHours: z.boolean().openapi({
      description:
        "Whether the workspace's office hours are open now. True when office hours are off, unset or invalid.",
      example: false,
    }),
    nextOpenAt: z.string().nullable().optional().openapi({
      description:
        "Time the office hours next open, as an ISO 8601 UTC string, looked up to 14 days ahead. Null while they're open, when they're off, or when no opening falls in the next 14 days.",
      example: "2026-03-16T08:00:00.000Z",
    }),
    estimatedWaitMinutes: z.number().nullable().optional().openapi({
      description:
        "Median time to a first reply, in whole minutes (at least 1), over conversations created in the last 30 days, leaving out test and spam conversations. Null when fewer than 3 such conversations had a reply.",
      example: 12,
    }),
    estimatedWaitRange: z
      .object({
        minMinutes: z.number().openapi({
          description:
            "25th percentile of the first-reply time, in whole minutes. At least 1.",
          example: 6,
        }),
        maxMinutes: z.number().openapi({
          description:
            "75th percentile of the first-reply time, in whole minutes. Never below `medianMinutes`.",
          example: 18,
        }),
        medianMinutes: z.number().openapi({
          description:
            "Median first-reply time, in whole minutes. Never below `minMinutes`.",
          example: 12,
        }),
        label: z.string().openapi({
          description:
            "Readable form of the range, such as `under 10 minutes`, `5–20 minutes`, `about 2 hours` or `about 1 business day`.",
          example: "5–20 minutes",
        }),
      })
      .nullable()
      .optional()
      .openapi({
        description:
          "Typical wait for a first reply, from the same 30-day sample as `estimatedWaitMinutes`. Null when there are too few replies to estimate.",
      }),
  })
  .openapi({
    description:
      "The support team's availability and an estimate of the wait for a first reply.",
  });

export async function teamPresence(db: Database) {
  const [online, storedHours, wait] = await Promise.all([
    agentsOnline(db),
    readSettingsKey(db, "metadata", "officeHours"),
    getWaitTimeEstimate(db),
  ]);
  const office = computeOfficeHoursStatus(storedHours, new Date());
  return {
    agentsOnline: online,
    withinOfficeHours: office.withinOfficeHours,
    nextOpenAt: office.nextOpenAt,
    estimatedWaitMinutes: wait?.medianMinutes ?? null,
    estimatedWaitRange: wait
      ? {
          minMinutes: wait.minMinutes,
          maxMinutes: wait.maxMinutes,
          medianMinutes: wait.medianMinutes,
          label: wait.label,
        }
      : null,
  };
}

const heartbeat = defineQuillsRoute({
  method: "put",
  path: "/support/presence",
  operationId: "sendQuillsAgentHeartbeat",
  summary: "Mark the caller as online in the support inbox",
  description:
    "Marks the caller as online for the team availability that customers see in the widget and the portal. Send it about every 30 seconds while the inbox is open: the mark lapses 90 seconds after the last heartbeat. A teammate whose chat availability is set to away doesn't count as online, heartbeat or not. Requires the `update` permission. Records no event.",
  action: "update",
  response: z.object({
    ok: z
      .literal(true)
      .openapi({ description: "Always `true`.", example: true }),
  }),
  responseDescription: "The heartbeat is stored",
  event: { none: "Expiring marker: the heartbeat lapses after 90 seconds" },
  handler: async ({ db, actor }) => {
    const expiresAt = sql`now() + make_interval(secs => ${PRESENCE_TTL_SECONDS})`;
    await db
      .insert(kvStore)
      .values({
        workspaceKey: "_",
        key: `${PRESENCE}${actor.principalId}`,
        value: {},
        expiresAt,
      })
      .onConflictDoUpdate({
        target: [kvStore.workspaceId, kvStore.workspaceKey, kvStore.key],
        set: { expiresAt },
      });
    return { ok: true as const };
  },
});

const portalPresence = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/support/presence",
  operationId: "getQuillsConversationPresence",
  summary: "Get the team's availability for the portal support pages",
  description:
    "Returns the support team's availability for the portal's support pages: whether a teammate is online, whether the office hours are open and when they next open, and the typical wait for a first reply. Sign-in is optional, and the answer holds no ID or email. `agentsOnline` is true while a teammate who isn't set to away has the inbox open. Answers 404 while the portal or its support pages are off, and 403 when the portal is private and the caller has no access.",
  action: "read",
  response: presenceSchema,
  responseDescription: "The team's availability",
  errors: { 404: "Portal not found or off, or its support pages are off" },
  handler: async ({ db, caller }) => {
    await requireSurface(db, "portal", caller, "messenger");
    return teamPresence(db);
  },
});

/** Teammate route: the inbox heartbeat. */
export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...heartbeat,
);

/** Portal route under /quills-public/{workspace}. */
export const portalPresenceRoutes = apiRouter().openapi(...portalPresence);
