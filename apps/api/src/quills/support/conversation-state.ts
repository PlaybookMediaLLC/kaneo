import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import {
  principal,
  user as customerUser,
} from "../../database/quills/schema/auth";
import { conversations } from "../../database/quills/schema/conversation";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { memberUserIds } from "../framework/platform-reads";
import {
  assigneeInput,
  changedConversation,
  conversationParams,
  endReasons,
  findConversation,
  loadConversation,
  priorities,
  statuses,
  systemNotice,
  type Conversation,
  type ConversationId,
} from "./conversation-model";
import { readReopenPolicy } from "./support-settings";
import {
  assignAgent,
  assignTeam,
  endConversation,
  requireClosable,
  resolveAssignee,
  resolveTeam,
  restoreFromSpam,
  setArchived,
  setPriority,
  setStatus,
  snooze,
} from "./conversation-ops";

/** A state route: lock the row, apply one change, return the conversation with `changed`. */
async function apply(
  db: Database,
  id: ConversationId,
  change: (conversation: Conversation) => Promise<boolean>,
) {
  const conversation = await findConversation(db, id, "write");
  const changed = await change(conversation);
  return { ...(await loadConversation(db, conversation.id)), changed };
}

const common = {
  action: "update" as const,
  params: conversationParams,
  response: changedConversation,
  responseDescription:
    "The conversation after the request, with `changed` saying whether anything changed",
};
const conversationMissing = "The conversation doesn't exist in this workspace";
const no409 = "Not returned by this route";

const setStatusRoute = defineQuillsRoute({
  ...common,
  method: "post",
  path: "/conversations/{conversationId}/status",
  operationId: "setQuillsConversationStatus",
  summary: "Set a conversation's status",
  description:
    "Sets the status to `open`, `snoozed` or `closed`. `snoozed` here means until the customer replies; use `POST /conversations/{conversationId}/snooze` for a wake time. Closing an open or snoozed conversation needs every attribute marked required to close filled (409 names the missing ones), sets `resolvedAt` and posts a `Conversation ended` notice that the customer also sees. Reopening a closed conversation clears its end reason, end note, spam marker and any offered-solution auto-close timer, and posts a `Conversation reopened` notice that the customer also sees. Setting the current status changes nothing (`changed: false`), except that `snoozed` on a conversation snoozed until a time switches it to until the customer replies. Requires the `update` permission. Records a `conversation.status_changed` event when something changed.",
  body: z.object({
    status: z.enum(statuses).openapi({
      description:
        "New status. `open`: reopen or wake the conversation. `snoozed`: set it aside until the customer replies. `closed`: close it without an end reason (use `POST /conversations/{conversationId}/end` to give one).",
      example: "closed",
    }),
  }),
  errors: {
    404: conversationMissing,
    409: "Closing is blocked because an attribute marked required to close is empty; the message names the missing attributes",
  },
  event: ({ params, body }, result) =>
    result.changed && {
      type: "conversation.status_changed",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { status: body.status },
    },
  handler: ({ db, actor, params, body }) =>
    apply(db, params.conversationId, async (conversation) => {
      if (body.status === "closed" && conversation.status !== "closed")
        await requireClosable(db, conversation);
      return setStatus(db, conversation, body.status, actor);
    }),
});

const snoozeRoute = defineQuillsRoute({
  ...common,
  method: "post",
  path: "/conversations/{conversationId}/snooze",
  operationId: "snoozeQuillsConversation",
  summary: "Snooze a conversation",
  description:
    "Snoozes the conversation until `until`, or until the customer replies when `until` is null. A customer message always wakes it; a timed snooze also reopens at `until`. Clears `resolvedAt` and any offered-solution auto-close timer; a closed conversation also loses its end reason, end note and spam marker. Posts a team-only transcript notice. Snoozing again with the same wake time changes nothing. Requires the `update` permission. Records a `conversation.status_changed` event when something changed.",
  body: z.object({
    until: z.iso.datetime({ offset: true }).max(64).nullable().openapi({
      description:
        "Wake time, ISO 8601 with a UTC offset. Null snoozes until the customer replies.",
      example: "2026-03-16T08:00:00Z",
    }),
  }),
  errors: { 404: conversationMissing, 409: no409 },
  event: ({ params }, result) =>
    result.changed && {
      type: "conversation.status_changed",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { status: "snoozed" },
    },
  handler: ({ db, actor, params, body }) =>
    apply(db, params.conversationId, (conversation) =>
      snooze(db, actor, conversation, body.until ? new Date(body.until) : null),
    ),
});

const endRoute = defineQuillsRoute({
  ...common,
  method: "post",
  path: "/conversations/{conversationId}/end",
  operationId: "endQuillsConversation",
  summary: "End a conversation with a reason",
  description:
    "Closes the conversation and stores why it ended. Closing an open or snoozed conversation for any reason other than `spam` needs every attribute marked required to close filled (409 names the missing ones). The reason `spam` files it as spam (`spamReason` `manual`), which takes it out of every view except `spam` and `archived`; any other reason clears an earlier spam marker. Sets `resolvedAt`. Posts a `Conversation ended` notice that the customer also sees when the conversation wasn't already closed. Ending an already closed conversation updates its reason and note; repeating the same reason and note changes nothing. Requires the `update` permission. Records a `conversation.status_changed` event with the reason when something changed.",
  body: z.object({
    reason: z.enum(endReasons).openapi({
      description:
        "Why the conversation ended. `resolved`: the question was answered. `tracked_as_feedback`: followed up as product feedback. `duplicate`: covered by another conversation. `no_response`: the customer stopped replying. `spam`: unwanted or abusive. `other`: anything else.",
      example: "resolved",
    }),
    note: z.string().trim().max(2000).optional().openapi({
      description:
        "Optional free-text note on why it ended, up to 2,000 characters. Omitted or empty stores no note and clears an earlier one.",
      example: "Customer confirmed the new password works.",
    }),
  }),
  errors: {
    404: conversationMissing,
    409: "Closing is blocked because an attribute marked required to close is empty; the message names the missing attributes",
  },
  event: ({ params, body }, result) =>
    result.changed && {
      type: "conversation.status_changed",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { status: "closed", reason: body.reason },
    },
  handler: ({ db, params, body }) =>
    apply(db, params.conversationId, async (conversation) => {
      // Filing spam is never blocked by a required attribute; any other close is.
      if (body.reason !== "spam" && conversation.status !== "closed")
        await requireClosable(db, conversation);
      return endConversation(db, conversation, body.reason, body.note || null);
    }),
});

const archiveRoute = defineQuillsRoute({
  ...common,
  method: "post",
  path: "/conversations/{conversationId}/archive",
  operationId: "archiveQuillsConversation",
  summary: "Archive a conversation",
  description:
    "Takes the conversation out of every inbox list and count except the archived view (`view=archived`) and sets `archivedAt`. The status doesn't change. A new customer message unarchives it. Archiving an archived conversation changes nothing. Requires the `update` permission. Records a `conversation.updated` event when something changed.",
  errors: { 404: conversationMissing, 409: no409 },
  event: ({ params }, result) =>
    result.changed && {
      type: "conversation.updated",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { archived: "true" },
    },
  handler: ({ db, params }) =>
    apply(db, params.conversationId, (conversation) =>
      setArchived(db, conversation, true),
    ),
});

const unarchiveRoute = defineQuillsRoute({
  ...common,
  method: "post",
  path: "/conversations/{conversationId}/unarchive",
  operationId: "unarchiveQuillsConversation",
  summary: "Unarchive a conversation",
  description:
    "Puts an archived conversation back in the inbox lists and counts and clears `archivedAt`. The status doesn't change. Unarchiving a conversation that isn't archived changes nothing. Requires the `update` permission. Records a `conversation.updated` event when something changed.",
  errors: { 404: conversationMissing, 409: no409 },
  event: ({ params }, result) =>
    result.changed && {
      type: "conversation.updated",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { archived: "false" },
    },
  handler: ({ db, params }) =>
    apply(db, params.conversationId, (conversation) =>
      setArchived(db, conversation, false),
    ),
});

const restoreSpamRoute = defineQuillsRoute({
  ...common,
  method: "post",
  path: "/conversations/{conversationId}/restore-spam",
  operationId: "restoreQuillsConversationFromSpam",
  summary: "Restore a spam-ended conversation",
  description:
    "Reopens a conversation that was ended as spam: the status becomes `open` and the end reason, end note, spam marker and `resolvedAt` are cleared, so it's back in the inbox lists and counts unless it's archived. Posts a team-only transcript notice. Always counts as a change. Requires the `update` permission. Records a `conversation.status_changed` event.",
  errors: {
    404: conversationMissing,
    409: "The conversation wasn't ended as spam",
  },
  event: ({ params }, result) =>
    result.changed && {
      type: "conversation.status_changed",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { status: "open", fromSpam: "true" },
    },
  handler: ({ db, params }) =>
    apply(db, params.conversationId, (conversation) =>
      restoreFromSpam(db, conversation),
    ),
});

const priorityRoute = defineQuillsRoute({
  ...common,
  method: "post",
  path: "/conversations/{conversationId}/priority",
  operationId: "setQuillsConversationPriority",
  summary: "Set a conversation's priority",
  description:
    "Sets the triage priority. A new priority posts a team-only transcript notice naming the caller. When a teammate other than the assignee does this on a snoozed conversation, it also wakes it (status `open`, `snoozedUntil` cleared), even if the priority is unchanged. Otherwise setting the current priority changes nothing. Requires the `update` permission. Records a `conversation.priority_changed` event when something changed.",
  body: z.object({
    priority: z.enum(priorities).openapi({
      description:
        "New priority. `none` clears it; `low`, `medium`, `high` and `urgent` go from lowest to highest.",
      example: "high",
    }),
  }),
  errors: { 404: conversationMissing, 409: no409 },
  event: ({ params, body }, result) =>
    result.changed && {
      type: "conversation.priority_changed",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { priority: body.priority },
    },
  handler: ({ db, actor, params, body }) =>
    apply(db, params.conversationId, (conversation) =>
      setPriority(db, actor, conversation, body.priority),
    ),
});

const assignRoute = defineQuillsRoute({
  ...common,
  method: "post",
  path: "/conversations/{conversationId}/assign",
  operationId: "assignQuillsConversation",
  summary: "Assign a conversation to a teammate",
  description:
    "Assigns the conversation to `me` (the caller), to the teammate principal of a current workspace member, or to nobody (null). Never changes the team. Assigning someone posts a `Conversation assigned to <name>` notice that the customer also sees; unassigning posts none. When the caller isn't the current assignee, a snoozed conversation also wakes (status `open`). Assigning the current assignee changes nothing. Requires the `update` permission. Records a `conversation.assigned` event when something changed.",
  body: z.object({ assigneePrincipalId: assigneeInput }),
  errors: {
    404: "The conversation doesn't exist in this workspace, or the assignee isn't the teammate principal of a current workspace member",
    409: no409,
  },
  event: ({ params, body }, result) =>
    result.changed && {
      type: "conversation.assigned",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: {
        field: "agent",
        cleared: String(body.assigneePrincipalId === null),
      },
    },
  load: ({ workspaceId }) => memberUserIds(workspaceId),
  handler: async ({ db, actor, params, body, loaded: members }) => {
    const assignee = await resolveAssignee(
      db,
      actor,
      members,
      body.assigneePrincipalId,
    );
    return apply(db, params.conversationId, (conversation) =>
      assignAgent(db, actor, conversation, assignee),
    );
  },
});

const teamRoute = defineQuillsRoute({
  ...common,
  method: "put",
  path: "/conversations/{conversationId}/team",
  operationId: "assignQuillsConversationTeam",
  summary: "Assign a conversation to a team",
  description:
    "Assigns the conversation to a team, or clears the team with null. Never changes the assigned teammate, and doesn't distribute the conversation to a team member. Assigning a team posts a `Conversation assigned to the <name> team` notice that the customer also sees. When the caller isn't the assignee, a snoozed conversation also wakes (status `open`). Assigning the current team changes nothing. Requires the `update` permission. Records a `conversation.assigned` event when something changed.",
  body: z.object({
    teamId: flexibleToTypeIdSchema("team").nullable().openapi({
      description:
        "Team to assign, as a TypeID or its UUID. The team must exist and not be deleted. Null clears the team.",
      example: "team_01m8rxv9wze05sk3nqtd18s18g",
    }),
  }),
  errors: {
    404: "The conversation or the team doesn't exist in this workspace, or the team is deleted",
    409: no409,
  },
  event: ({ params, body }, result) =>
    result.changed && {
      type: "conversation.assigned",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { field: "team", cleared: String(body.teamId === null) },
    },
  handler: async ({ db, actor, params, body }) => {
    const team = await resolveTeam(db, body.teamId);
    return apply(db, params.conversationId, (conversation) =>
      assignTeam(db, actor, conversation, team),
    );
  },
});

const contactEmailRoute = defineQuillsRoute({
  ...common,
  method: "put",
  path: "/conversations/{conversationId}/contact-email",
  operationId: "captureQuillsVisitorContactEmail",
  summary: "Store a contact email for the conversation's visitor",
  description:
    "Stores an email address for following up with the visitor, for example an anonymous widget visitor. It's saved, lowercased, as the visitor's contact email and as the conversation's visitor email, each only where none is set yet: an address already on file is never replaced. The customer isn't notified. Changes nothing when both already have an address. Requires the `update` permission. Records a `conversation.updated` event when something changed.",
  body: z.object({
    email: z.email().max(320).openapi({
      description: "Email address of the visitor. Up to 320 characters.",
      example: "dana@example.com",
    }),
  }),
  errors: { 404: conversationMissing, 409: no409 },
  event: ({ params }, result) =>
    result.changed && {
      type: "conversation.updated",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { field: "visitorEmail" },
    },
  handler: ({ db, params, body }) =>
    apply(db, params.conversationId, async (conversation) => {
      const email = body.email.trim().toLowerCase();
      const visitor = await db
        .update(principal)
        .set({ contactEmail: email })
        .where(
          and(
            eq(principal.id, conversation.visitorPrincipalId),
            isNull(principal.contactEmail),
          ),
        )
        .returning({ id: principal.id });
      const row = await db
        .update(conversations)
        .set({ visitorEmail: email, updatedAt: new Date() })
        .where(
          and(
            eq(conversations.id, conversation.id),
            isNull(conversations.visitorEmail),
          ),
        )
        .returning({ id: conversations.id });
      return visitor.length + row.length > 0;
    }),
});

const translationRoute = defineQuillsRoute({
  ...common,
  method: "put",
  path: "/conversations/{conversationId}/translation",
  operationId: "setQuillsInboxTranslationEnabled",
  summary: "Turn inbox translation on or off for a conversation",
  description:
    "Turns inbox translation on or off for this conversation (`translation.enabled`). Turning it on also clears a dismissed suggestion. Stores the setting only: messages aren't translated by this operation. Setting the current value changes nothing. Requires the `update` permission. Records a `conversation.updated` event when something changed.",
  body: z.object({
    enabled: z.boolean().openapi({
      description: "True turns translation on, false turns it off.",
      example: true,
    }),
  }),
  errors: { 404: conversationMissing, 409: no409 },
  event: ({ params, body }, result) =>
    result.changed && {
      type: "conversation.updated",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { field: "translation", enabled: String(body.enabled) },
    },
  handler: ({ db, params, body }) =>
    apply(db, params.conversationId, async (conversation) => {
      if (conversation.translationEnabled === body.enabled) return false;
      await db
        .update(conversations)
        .set({
          translationEnabled: body.enabled,
          ...(body.enabled && { translationDismissedAt: null }),
          updatedAt: new Date(),
        })
        .where(eq(conversations.id, conversation.id));
      return true;
    }),
});

const dismissRoute = defineQuillsRoute({
  ...common,
  method: "post",
  path: "/conversations/{conversationId}/translation/dismiss",
  operationId: "dismissQuillsInboxTranslationSuggestion",
  summary: "Dismiss the translation suggestion for a conversation",
  description:
    "Records that a teammate dismissed the suggestion to translate this conversation (`translation.dismissedAt`), so it isn't offered again. Dismissing again changes nothing. Requires the `update` permission. Records a `conversation.updated` event when something changed.",
  errors: { 404: conversationMissing, 409: no409 },
  event: ({ params }, result) =>
    result.changed && {
      type: "conversation.updated",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { field: "translationDismissedAt" },
    },
  handler: ({ db, params }) =>
    apply(db, params.conversationId, async (conversation) => {
      if (conversation.translationDismissedAt) return false;
      await db
        .update(conversations)
        .set({ translationDismissedAt: new Date(), updatedAt: new Date() })
        .where(eq(conversations.id, conversation.id));
      return true;
    }),
});

const availabilityRoute = defineQuillsRoute({
  method: "put",
  path: "/support/availability",
  operationId: "setQuillsAgentAvailability",
  summary: "Set your chat availability",
  description:
    "Sets the caller's own chat availability; it can't be set for another teammate. While `away`, the caller never counts as an online agent in what customers see, even with the inbox open. Setting the current value changes nothing. Requires the `update` permission. Records an `agent.availability_changed` event when something changed.",
  action: "update",
  body: z.object({
    availability: z.enum(["online", "away"]).openapi({
      description:
        "New availability. `online`: counts as an online agent while the inbox is open. `away`: never counts as online.",
      example: "away",
    }),
  }),
  response: z.object({
    principalId: z.string().openapi({
      description: "Principal ID of the caller.",
      example: "principal_01m8rxv9wze05sk3n53hn2z16n",
    }),
    availability: z.enum(["online", "away"]).openapi({
      description: "The caller's availability after the request.",
      example: "away",
    }),
    changed: z.boolean().openapi({
      description:
        "True when the availability changed. False when it already had this value.",
      example: true,
    }),
  }),
  responseDescription: "The caller's availability",
  event: (_input, result) =>
    result.changed && {
      type: "agent.availability_changed",
      entityType: "principal",
      entityId: result.principalId,
      payload: { availability: result.availability },
    },
  handler: async ({ db, actor, body }) => {
    const changed = await db
      .update(principal)
      .set({ chatAvailability: body.availability })
      .where(
        and(
          eq(principal.id, actor.principalId),
          ne(principal.chatAvailability, body.availability),
        ),
      )
      .returning({ id: principal.id });
    return {
      principalId: actor.principalId,
      availability: body.availability,
      changed: changed.length > 0,
    };
  },
});

const setRequesterRoute = defineQuillsRoute({
  ...common,
  method: "patch",
  path: "/conversations/{conversationId}/requester",
  operationId: "setQuillsConversationRequester",
  summary: "Override the customer requester on a conversation",
  description:
    "Makes the person with this email address the conversation's visitor (requester), for example when a forwarded email was attributed to the wrong sender. The address is matched case-insensitively; when nobody has it, a new customer account and profile are created. Sets `visitorEmail` to the address and clears `forwardParseFailed`. Changes nothing when that person is already the requester with that address and no warning is set. Requires the `update` permission. Records a `conversation.requester_changed` event with the new visitor's principal ID when something changed.",
  body: z.object({
    email: z.email().max(320).openapi({
      description: "Email address of the requester. Up to 320 characters.",
      example: "dana@example.com",
    }),
    name: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "Display name for a newly created customer account or profile, 1 to 200 characters. Defaults to the part of the address before `@`. Ignored when the person already has both.",
      example: "Dana Whitfield",
    }),
  }),
  errors: { 404: conversationMissing, 409: no409 },
  event: ({ params }, result) =>
    result.changed && {
      type: "conversation.requester_changed",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { visitorPrincipalId: result.visitorPrincipalId },
    },
  handler: ({ db, params, body }) =>
    apply(db, params.conversationId, async (conversation) => {
      const address = body.email.trim().toLowerCase();
      const displayName = (body.name ?? address.split("@")[0]!).slice(0, 200);
      const findUser = async () =>
        (
          await db
            .select({ id: customerUser.id })
            .from(customerUser)
            .where(sql`lower(${customerUser.email}) = ${address}`)
            .limit(1)
        )[0];
      if (!(await findUser())) {
        await db
          .insert(customerUser)
          .values({
            name: displayName,
            email: address,
            emailVerified: false,
          })
          .onConflictDoNothing();
      }
      const identity = (await findUser())!;
      await db
        .insert(principal)
        .values({
          userId: identity.id,
          role: "user",
          type: "user",
          displayName,
          createdAt: new Date(),
        })
        .onConflictDoNothing();
      const [nextVisitor] = await db
        .select({ id: principal.id })
        .from(principal)
        .where(eq(principal.userId, identity.id))
        .limit(1);
      if (!nextVisitor) return false;
      const changed =
        conversation.visitorPrincipalId !== nextVisitor.id ||
        conversation.visitorEmail !== address ||
        conversation.forwardParseFailed;
      if (!changed) return false;
      await db
        .update(conversations)
        .set({
          visitorPrincipalId: nextVisitor.id,
          visitorEmail: address,
          forwardParseFailed: false,
          updatedAt: new Date(),
        })
        .where(eq(conversations.id, conversation.id));
      return true;
    }),
});

const offerSolutionRoute = defineQuillsRoute({
  ...common,
  method: "post",
  path: "/conversations/{conversationId}/offer-solution",
  operationId: "offerQuillsConversationSolution",
  summary: "Offer a solution and start the auto-close timer",
  description:
    "Marks that a solution was offered and starts a quiet auto-close timer, leaving the status unchanged. Posts a transcript notice that the customer also sees. A background sweep posts one customer-visible check-in reminder shortly before the deadline (the workspace reopen policy's `reminderBeforeCloseHours`, 24 by default) and, if the conversation is still open at the deadline, closes it as `resolved`, unless an attribute marked required to close is empty, in which case the timer is dropped. A teammate or customer reply cancels the timer. Calling it again restarts the timer. A closed conversation changes nothing. Requires the `update` permission. Records a `conversation.solution_offered` event when something changed.",
  body: z
    .object({
      autoCloseAfterDays: z.number().int().min(1).max(30).optional().openapi({
        description:
          "Days until the conversation closes quietly, 1 to 30. Defaults to the workspace reopen policy's `autoCloseAfterDays` (5 unless changed).",
        example: 5,
      }),
    })
    .default({}),
  errors: { 404: conversationMissing, 409: no409 },
  event: ({ params }, result) =>
    result.changed && {
      type: "conversation.solution_offered",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: {},
    },
  handler: ({ db, params, body }) =>
    apply(db, params.conversationId, async (conversation) => {
      if (conversation.status === "closed") return false;
      const policy = await readReopenPolicy(db);
      const days = body.autoCloseAfterDays ?? policy.autoCloseAfterDays;
      const now = new Date();
      const autoCloseAt = new Date(now.getTime() + days * 86_400_000);
      await db
        .update(conversations)
        .set({
          solutionOfferedAt: now,
          closeReminderSentAt: null,
          autoCloseAt,
          updatedAt: now,
        })
        .where(eq(conversations.id, conversation.id));
      await systemNotice(
        db,
        conversation.id,
        `Solution offered — waiting for customer confirmation (auto-closes quietly in ${days} days if resolved).`,
      );
      return true;
    }),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...setStatusRoute)
  .openapi(...snoozeRoute)
  .openapi(...endRoute)
  .openapi(...restoreSpamRoute)
  .openapi(...archiveRoute)
  .openapi(...unarchiveRoute)
  .openapi(...priorityRoute)
  .openapi(...assignRoute)
  .openapi(...teamRoute)
  .openapi(...contactEmailRoute)
  .openapi(...translationRoute)
  .openapi(...dismissRoute)
  .openapi(...availabilityRoute)
  .openapi(...setRequesterRoute)
  .openapi(...offerSolutionRoute);
