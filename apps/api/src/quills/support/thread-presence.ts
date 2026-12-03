import { and, eq, gt, inArray, ne, sql } from "drizzle-orm";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { kvStore } from "../../database/quills/schema/kv";
import {
  defineQuillsRoute,
  type Database,
  type QuillsActor,
} from "../framework/define-route";
import { memberUserIds } from "../framework/platform-reads";
import { conversationParams, findConversation } from "./conversation-model";
import { assertTeamVisible, resolveAllowedTeamIds } from "./team-scope";
import { findTicket, ticketParams } from "./ticket-view";

// Per-thread teammate presence for collision detection (#324).
// Each open thread sends a short heartbeat (`viewing` or `replying`) kept for 25 seconds in
// kv_store. Reads look up current workspace members by exact keys (index-backed, never LIKE) and exclude the caller.

const PREFIX = "support:thread-presence:";
const TTL_SECONDS = 25;

const stateSchema = z.enum(["viewing", "replying"]).openapi({
  description:
    "What the teammate is doing on the thread. `viewing`: has it open. `replying`: is writing a reply.",
  example: "replying",
});
const storedSchema = z.object({
  state: stateSchema,
  updatedAt: z.string(),
});

export const threadViewerSchema = z
  .object({
    principalId: z.string().openapi({
      description: "Principal ID of the teammate.",
      example: "principal_01m8rxv9wze05sk3n53hn2z16n",
    }),
    displayName: z.string().nullable().openapi({
      description: "Teammate's display name. Null when not set.",
      example: "Priya Natarajan",
    }),
    avatarUrl: z.string().nullable().openapi({
      description:
        "URL of the teammate's profile picture. Null when there's none.",
      example: "https://example.com/avatars/priya.png",
    }),
    state: stateSchema,
    updatedAt: responseTimestamp.openapi({
      description: "Time of the teammate's last report, in ISO 8601 UTC.",
      example: "2026-03-14T09:26:41.000Z",
    }),
  })
  .openapi({
    description: "A teammate with a live presence marker on the thread.",
  });

const viewersResponse = z.object({
  viewers: z.array(threadViewerSchema).openapi({
    description:
      "Other teammates with a live marker on the thread, those replying first, then by display name. Never includes the caller. Empty when nobody else is there.",
  }),
});

const okResponse = z.object({
  ok: z.literal(true).openapi({ description: "Always `true`.", example: true }),
});

const keyFor = (kind: "c" | "t", threadId: string, principalId: string) =>
  `${PREFIX}${kind}:${threadId}:${principalId}`;

async function writeViewer(
  db: Database,
  actor: QuillsActor,
  kind: "c" | "t",
  threadId: string,
  state: z.infer<typeof stateSchema>,
) {
  const now = new Date();
  const expiresAt = sql`now() + make_interval(secs => ${TTL_SECONDS})`;
  await db
    .insert(kvStore)
    .values({
      workspaceKey: "_",
      key: keyFor(kind, threadId, actor.principalId),
      value: { state, updatedAt: now.toISOString() },
      expiresAt,
    })
    .onConflictDoUpdate({
      target: [kvStore.workspaceId, kvStore.workspaceKey, kvStore.key],
      set: {
        value: { state, updatedAt: now.toISOString() },
        expiresAt,
      },
    });
  return { ok: true as const };
}

async function listViewers(
  db: Database,
  actor: QuillsActor,
  members: readonly string[],
  kind: "c" | "t",
  threadId: string,
) {
  if (!members.length) return { viewers: [] };
  const teammates = await db
    .select({
      id: principal.id,
      displayName: principal.displayName,
      avatarUrl: principal.avatarUrl,
    })
    .from(principal)
    .where(
      and(
        inArray(principal.kaneoUserId, members),
        ne(principal.id, actor.principalId),
      ),
    );
  if (!teammates.length) return { viewers: [] };

  const byKey = new Map(
    teammates.map((teammate) => [
      keyFor(kind, threadId, teammate.id),
      teammate,
    ]),
  );
  const rows = await db
    .select({ key: kvStore.key, value: kvStore.value })
    .from(kvStore)
    .where(
      and(
        eq(kvStore.workspaceKey, "_"),
        inArray(kvStore.key, [...byKey.keys()]),
        gt(kvStore.expiresAt, sql`now()`),
      ),
    );

  const viewers: z.input<typeof threadViewerSchema>[] = [];
  for (const row of rows) {
    const teammate = byKey.get(row.key);
    const parsed = storedSchema.safeParse(row.value);
    if (!teammate || !parsed.success) continue;
    const updatedAt = new Date(parsed.data.updatedAt);
    if (Number.isNaN(updatedAt.getTime())) continue;
    viewers.push({
      principalId: teammate.id,
      displayName: teammate.displayName,
      avatarUrl: teammate.avatarUrl,
      state: parsed.data.state,
      updatedAt,
    });
  }
  viewers.sort((a, b) =>
    a.state === b.state
      ? (a.displayName ?? "").localeCompare(b.displayName ?? "")
      : a.state === "replying"
        ? -1
        : 1,
  );
  return { viewers };
}

const setConversationViewer = defineQuillsRoute({
  method: "put",
  path: "/conversations/{conversationId}/presence",
  operationId: "setQuillsConversationViewer",
  summary: "Report that the caller is viewing or replying to a conversation",
  description:
    "Records that the caller is viewing or replying to the conversation, so other teammates are warned before two replies collide. The marker expires 25 seconds after the last report; report again before then to stay listed. A new report replaces the caller's previous state. Team-only: customers never see it. Requires the `read` permission. A caller without the `update` permission who belongs to teams can report only on conversations assigned to one of those teams; any other conversation answers 404. Records no event.",
  action: "read",
  callerActions: true,
  params: conversationParams,
  body: z.object({ state: stateSchema }),
  response: okResponse,
  responseDescription: "Presence marker recorded",
  errors: {
    404: "Conversation not found or not visible to the caller's teams",
    409: "Not returned by this route",
  },
  event: { none: "Expiring 25-second presence marker" },
  handler: async ({ db, workspaceId, actor, actions, params, body }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const conversation = await findConversation(db, params.conversationId);
    assertTeamVisible(
      allowedTeams,
      conversation.assignedTeamId,
      "Conversation",
    );
    return writeViewer(db, actor, "c", conversation.id, body.state);
  },
});

const listConversationViewers = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/presence",
  operationId: "listQuillsConversationViewers",
  summary:
    "List other teammates currently viewing or replying to a conversation",
  description:
    "Lists the other teammates viewing or replying to the conversation right now: those whose marker hasn't expired (25 seconds after their last report). The caller and people who are no longer workspace members are left out. Teammates replying come first, then by display name. Requires the `read` permission. A caller without the `update` permission who belongs to teams can read only conversations assigned to one of those teams; any other conversation answers 404.",
  action: "read",
  callerActions: true,
  params: conversationParams,
  response: viewersResponse,
  responseDescription: "Active teammates on this conversation",
  errors: {
    404: "Conversation not found or not visible to the caller's teams",
    409: "Not returned by this route",
  },
  load: ({ workspaceId }) => memberUserIds(workspaceId),
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    params,
    loaded: members,
  }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const conversation = await findConversation(db, params.conversationId);
    assertTeamVisible(
      allowedTeams,
      conversation.assignedTeamId,
      "Conversation",
    );
    return listViewers(db, actor, members, "c", conversation.id);
  },
});

const ticketErrors = {
  404: "Ticket not found, deleted or not visible to the caller's teams",
};

const setTicketViewer = defineQuillsRoute({
  method: "put",
  path: "/tickets/{ticketId}/presence",
  operationId: "setQuillsTicketViewer",
  summary: "Report that the caller is viewing or replying to a ticket",
  description:
    "Records that the caller is viewing or replying to the ticket, so other teammates are warned before two replies collide. The marker expires 25 seconds after the last report; report again before then to stay listed. A new report replaces the caller's previous state. Team-only: customers never see it. Requires the `read` permission. A caller without the `update` permission who belongs to teams can report only on tickets assigned to one of those teams; any other ticket answers 404. Records no event.",
  action: "read",
  callerActions: true,
  params: ticketParams,
  body: z.object({ state: stateSchema }),
  response: okResponse,
  responseDescription: "Presence marker recorded",
  errors: ticketErrors,
  event: { none: "Expiring 25-second presence marker" },
  handler: async ({ db, workspaceId, actor, actions, params, body }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const ticket = await findTicket(db, params.ticketId);
    assertTeamVisible(allowedTeams, ticket.assigneeTeamId, "Ticket");
    return writeViewer(db, actor, "t", ticket.id, body.state);
  },
});

const listTicketViewers = defineQuillsRoute({
  method: "get",
  path: "/tickets/{ticketId}/presence",
  operationId: "listQuillsTicketViewers",
  summary: "List other teammates currently viewing or replying to a ticket",
  description:
    "Lists the other teammates viewing or replying to the ticket right now: those whose marker hasn't expired (25 seconds after their last report). The caller and people who are no longer workspace members are left out. Teammates replying come first, then by display name. Requires the `read` permission. A caller without the `update` permission who belongs to teams can read only tickets assigned to one of those teams; any other ticket answers 404.",
  action: "read",
  callerActions: true,
  params: ticketParams,
  response: viewersResponse,
  responseDescription: "Active teammates on this ticket",
  errors: ticketErrors,
  load: ({ workspaceId }) => memberUserIds(workspaceId),
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    params,
    loaded: members,
  }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const ticket = await findTicket(db, params.ticketId);
    assertTeamVisible(allowedTeams, ticket.assigneeTeamId, "Ticket");
    return listViewers(db, actor, members, "t", ticket.id);
  },
});

/** Teammate routes for per-conversation and per-ticket collision presence (#324). */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...setConversationViewer)
  .openapi(...listConversationViewers)
  .openapi(...setTicketViewer)
  .openapi(...listTicketViewers);
