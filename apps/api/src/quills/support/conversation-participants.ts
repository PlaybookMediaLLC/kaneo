import { and, asc, eq, or, sql } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal, user } from "../../database/quills/schema/auth";
import {
  conversationFollowers,
  conversationParticipants,
} from "../../database/quills/schema/conversation";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { isCustomer, realEmail } from "../directory/customer";
import {
  conversationParams,
  findConversation,
  notFound,
  systemNotice,
  type ConversationId,
} from "./conversation-model";
import { assertTeamVisible, resolveAllowedTeamIds } from "./team-scope";

// Customers added to a conversation beyond its visitor (group threads). Teammates are never participants.

const participant = z.object({
  principalId: z.string().openapi({
    description: "Principal ID of the customer (TypeID).",
    example: "principal_01m8ry2xt8fzv9y3vahq9h816h",
  }),
  name: z.string().nullable().openapi({
    description:
      "Customer's account name, or their display name. Null when neither is set.",
    example: "Jordan Lee",
  }),
  email: z.string().nullable().openapi({
    description:
      "Customer's account email, else their contact email. Null when they have neither or only a generated placeholder address.",
    example: "jordan@example.com",
  }),
  addedByPrincipalId: z.string().nullable().openapi({
    description:
      "Principal ID of the teammate who added the customer (TypeID). Null when unknown.",
    example: "principal_01m8rxs1h9fk3s7qprjefcmm25",
  }),
  createdAt: responseTimestamp.openapi({
    description: "Time the customer was added, in ISO 8601 UTC.",
    example: "2026-03-14T09:45:00.000Z",
  }),
});
const teamScope =
  "Callers without the `update` permission who belong to teams only reach conversations assigned to those teams.";
const label = sql<
  string | null
>`coalesce(${user.name}, ${principal.displayName})`;

const participantsOf = async (db: Database, conversationId: ConversationId) =>
  (
    await db
      .select({
        principalId: conversationParticipants.principalId,
        name: label,
        accountEmail: user.email,
        contactEmail: principal.contactEmail,
        addedByPrincipalId: conversationParticipants.addedByPrincipalId,
        createdAt: conversationParticipants.createdAt,
      })
      .from(conversationParticipants)
      .innerJoin(
        principal,
        eq(principal.id, conversationParticipants.principalId),
      )
      .leftJoin(user, eq(user.id, principal.userId))
      .where(eq(conversationParticipants.conversationId, conversationId))
      .orderBy(asc(conversationParticipants.createdAt))
      .limit(500)
  ).map(({ accountEmail, contactEmail, ...row }) => ({
    ...row,
    email: realEmail(accountEmail) ?? realEmail(contactEmail),
  }));

const result = z.object({
  conversationId: z.string().openapi({
    description: "Conversation ID (TypeID).",
    example: "conversation_01m8ry2xt8fzv9y3vgkyf110vz",
  }),
  principalId: z.string().openapi({
    description:
      "Principal ID of the customer who was added or removed (TypeID).",
    example: "principal_01m8ry2xt8fzv9y3vahq9h816h",
  }),
  changed: z.boolean().openapi({
    description:
      "Whether the participant list changed. False when the customer was already in (or already out of) the list, or is the conversation's visitor.",
    example: true,
  }),
  participants: z.array(participant).openapi({
    description: "Participants after the change, oldest first.",
  }),
});

const listParticipants = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/participants",
  operationId: "listQuillsConversationParticipants",
  summary: "List the customers added to a conversation",
  description: `Lists the customers added to the conversation besides its visitor (group threads), oldest first, at most 500. Teammates are never participants. Generated placeholder addresses are never shown. ${teamScope} Requires the \`read\` permission.`,
  action: "read",
  callerActions: true,
  params: conversationParams,
  response: z.object({
    items: z
      .array(participant)
      .openapi({ description: "Participants, oldest first." }),
  }),
  responseDescription: "Participants",
  errors: {
    404: "Conversation not found or hidden from the caller",
    409: "Not returned by this route",
  },
  handler: async ({ db, workspaceId, actor, actions, params }) => {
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
    return { items: await participantsOf(db, conversation.id) };
  },
});

const addParticipant = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/participants",
  operationId: "addQuillsConversationParticipant",
  summary: "Add a customer to a conversation",
  description:
    "Adds an existing customer of this workspace to the conversation, found by principal ID or by account or contact email (create the person first if they don't exist). Idempotent; adding the conversation's visitor changes nothing. A change posts an internal notice on the transcript. Requires the `update` permission. Records a `conversation.participant_added` event when the customer was added.",
  action: "update",
  params: conversationParams,
  body: z
    .object({
      principalId: flexibleToTypeIdSchema("principal").optional().openapi({
        description:
          "Principal ID of the customer (TypeID or UUID). Send this or `email`, not both.",
        example: "principal_01m8ry2xt8fzv9y3vahq9h816h",
      }),
      email: z.email().max(320).optional().openapi({
        description:
          "Account or contact email of the customer, matched case-insensitively; the oldest match wins. Send this or `principalId`, not both.",
        example: "jordan@example.com",
      }),
    })
    .refine((b) => (b.principalId === undefined) !== (b.email === undefined), {
      message: "Provide exactly one of principalId or email",
    }),
  response: result,
  responseDescription: "The participant list",
  errors: {
    404: "Conversation not found, or no customer matches the ID or email",
    409: "Not returned by this route",
  },
  event: ({ params }, result) =>
    result.changed && {
      type: "conversation.participant_added",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { principalId: result.principalId },
    },
  handler: async ({ db, actor, params, body }) => {
    const conversation = await findConversation(
      db,
      params.conversationId,
      true,
    );
    const email = body.email?.trim().toLowerCase();
    const [person] = await db
      .select({ id: principal.id, name: label })
      .from(principal)
      .innerJoin(user, eq(user.id, principal.userId))
      .where(
        and(
          isCustomer,
          body.principalId
            ? eq(principal.id, body.principalId)
            : or(
                sql`lower(${user.email}) = ${email}`,
                sql`lower(${principal.contactEmail}) = ${email}`,
              ),
        ),
      )
      .orderBy(principal.createdAt)
      .limit(1);
    if (!person) throw notFound("Person");
    const added =
      person.id === conversation.visitorPrincipalId
        ? []
        : await db
            .insert(conversationParticipants)
            .values({
              conversationId: conversation.id,
              principalId: person.id,
              addedByPrincipalId: actor.principalId,
            })
            .onConflictDoNothing()
            .returning({ id: conversationParticipants.principalId });
    if (added.length)
      await systemNotice(
        db,
        conversation.id,
        `${person.name ?? "A customer"} was added to the conversation`,
        { internal: true },
      );
    return {
      conversationId: conversation.id,
      principalId: person.id,
      changed: added.length > 0,
      participants: await participantsOf(db, conversation.id),
    };
  },
});

const removeParticipant = defineQuillsRoute({
  method: "delete",
  path: "/conversations/{conversationId}/participants/{principalId}",
  operationId: "removeQuillsConversationParticipant",
  summary: "Remove a customer from a conversation",
  description:
    "Removes a customer from the conversation's participants. Idempotent for a person of this workspace who isn't a participant. A change posts an internal notice on the transcript. Requires the `update` permission. Records a `conversation.participant_removed` event when the customer was removed.",
  action: "update",
  params: conversationParams.extend({
    principalId: flexibleToTypeIdSchema("principal").openapi({
      description:
        "Principal ID of the customer to remove. Accepts the TypeID or its UUID.",
      example: "principal_01m8ry2xt8fzv9y3vahq9h816h",
    }),
  }),
  response: result,
  responseDescription: "The participant list",
  errors: {
    404: "Conversation or person not found",
    409: "Not returned by this route",
  },
  event: ({ params }, result) =>
    result.changed && {
      type: "conversation.participant_removed",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { principalId: params.principalId },
    },
  handler: async ({ db, params }) => {
    const conversation = await findConversation(
      db,
      params.conversationId,
      true,
    );
    const [person] = await db
      .select({ id: principal.id, name: label })
      .from(principal)
      .leftJoin(user, eq(user.id, principal.userId))
      .where(eq(principal.id, params.principalId));
    if (!person) throw notFound("Person");
    const removed = await db
      .delete(conversationParticipants)
      .where(
        and(
          eq(conversationParticipants.conversationId, conversation.id),
          eq(conversationParticipants.principalId, person.id),
        ),
      )
      .returning({ id: conversationParticipants.principalId });
    if (removed.length)
      await systemNotice(
        db,
        conversation.id,
        `${person.name ?? "A customer"} was removed from the conversation`,
        { internal: true },
      );
    return {
      conversationId: conversation.id,
      principalId: person.id,
      changed: removed.length > 0,
      participants: await participantsOf(db, conversation.id),
    };
  },
});

const follower = z.object({
  principalId: z.string().openapi({
    description: "Principal ID of the teammate (TypeID).",
    example: "principal_01m8rxs1h9fk3s7qprjefcmm25",
  }),
  name: z.string().nullable().openapi({
    description: "Teammate's display name. Null when unset.",
    example: "Dana Whitaker",
  }),
  avatarUrl: z.string().nullable().openapi({
    description: "URL of the teammate's avatar. Null when unset.",
    example: "https://example.com/avatars/dana.png",
  }),
  createdAt: responseTimestamp.openapi({
    description: "Time the teammate started following, in ISO 8601 UTC.",
    example: "2026-03-14T09:20:00.000Z",
  }),
});

const listFollowers = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/followers",
  operationId: "listQuillsConversationFollowers",
  summary: "List teammates following a conversation (including forwarders)",
  description: `Lists the teammates who follow the conversation, including teammates who forwarded its email into the inbox, oldest first, at most 100. ${teamScope} Requires the \`read\` permission.`,
  action: "read",
  callerActions: true,
  params: conversationParams,
  response: z.object({
    items: z
      .array(follower)
      .openapi({ description: "Followers, oldest first." }),
  }),
  responseDescription: "Teammate followers",
  errors: {
    404: "Conversation not found or hidden from the caller",
    409: "Not returned by this route",
  },
  handler: async ({ db, workspaceId, actor, actions, params }) => {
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
    const items = await db
      .select({
        principalId: conversationFollowers.principalId,
        name: principal.displayName,
        avatarUrl: principal.avatarUrl,
        createdAt: conversationFollowers.createdAt,
      })
      .from(conversationFollowers)
      .innerJoin(principal, eq(principal.id, conversationFollowers.principalId))
      .where(eq(conversationFollowers.conversationId, conversation.id))
      .orderBy(asc(conversationFollowers.createdAt))
      .limit(100);
    return { items };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listParticipants)
  .openapi(...addParticipant)
  .openapi(...removeParticipant)
  .openapi(...listFollowers);
