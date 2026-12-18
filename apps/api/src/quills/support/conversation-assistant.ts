import { productById, productId } from "../products/model";
import { latestInvolvement } from "./assistant-involvement";
import { and, eq, inArray, sql } from "drizzle-orm";
import { isTypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  ASSISTANT_INVOLVEMENT_STATUSES,
  assistantInvolvements,
} from "../../database/quills/schema/assistant";
import { principal } from "../../database/quills/schema/auth";
import { conversations } from "../../database/quills/schema/conversation";
import { posts } from "../../database/quills/schema/posts";
import { defineQuillsRoute } from "../framework/define-route";
import { loadCustomer, realEmail } from "../directory/customer";
import { loadProjects, visiblePost } from "../feedback/visibility";
import { conversationVisibilitySql } from "./visibility";
import { assertTeamVisible, resolveAllowedTeamIds } from "./team-scope";
import { BUCKETS } from "./assistant-buckets";
import { notArchived, notSpam } from "./conversation-list";
import {
  conflict,
  conversationItem,
  conversationParams,
  findConversation,
  loadConversation,
  messageText,
  preview,
  realConversation,
} from "./conversation-model";
import { insertReply } from "./conversation-ops";
import { loadMessage, messageSchema } from "./message-model";

// The assistant side of the inbox (RFC 0001, lane G2) and the outbound start. See CONVERSATIONS.md.

/** A stored source list is not bounded by a schema; the response is. */
const MAX_SOURCES = 50;
/** One stored citation. Imported rows are not validated: a malformed entry is left out. */
const storedSource = z.object({
  type: z.string(),
  id: z.string(),
  title: z.string().nullish(),
  url: z.string().nullish(),
});

const start = defineQuillsRoute({
  method: "post",
  path: "/conversations",
  operationId: "startQuillsAgentConversation",
  summary: "Start a conversation with a customer",
  description:
    "Opens an open email conversation with an identified customer, assigned to the caller, whose first message is the caller's plain-text reply. The optional subject defaults to the first 140 characters of the message. The request sends nothing itself: after commit, its `message.created` event makes the delivery worker mail the message to the customer, and the customer's mail reply threads back into the conversation. A lead (an anonymous visitor), a blocked customer and a customer with no real email address are refused with 409. A teammate, a test customer or a principal of another workspace answers 404. Requires the `update` permission. Records a `conversation.agent_started` event and a `message.created` event.",
  action: "update",
  body: z.object({
    productId: productId.optional(),
    targetPrincipalId: flexibleToTypeIdSchema("principal").openapi({
      description:
        "Principal ID of the customer to write to. Must be an identified, unblocked customer of this workspace with a real email address. Accepts the TypeID or its UUID.",
      example: "principal_01m8rxv9wze05sk3mrfwrkfn67",
    }),
    subject: z
      .string()
      .max(140)
      .regex(/^[^\r\n]*$/)
      .refine((v) => !v.includes("\0"), "Invalid subject")
      .trim()
      .min(1)
      .optional()
      .openapi({
        description:
          "A single-line email subject. Defaults to the start of the message.",
        example: "Your export is ready",
      }),
    content: messageText,
  }),
  response: z.object({
    conversation: conversationItem.openapi({
      description: "The new conversation, as the inbox list shows it.",
    }),
    message: messageSchema,
  }),
  responseDescription: "The new conversation and its first message",
  errors: {
    404: "Person not found: not a customer of this workspace, or a teammate or test customer",
    409: "The customer can't receive the message: a lead (not identified), blocked, or without a real email address",
  },
  // `message.created` also drives the reply mail, as for every teammate reply on an email thread.
  event: (_input, result) => [
    {
      type: "conversation.agent_started" as const,
      entityType: "conversation" as const,
      entityId: result.conversation.id,
      payload: { messageId: result.message.id } as Record<string, string>,
    },
    {
      type: "message.created" as const,
      entityType: "conversation_message" as const,
      entityId: result.message.id,
      payload: { conversationId: result.conversation.id },
    },
  ],
  handler: async ({ db, actor, body }) => {
    const target = await loadCustomer(db, body.targetPrincipalId);
    if (target.type !== "user")
      throw conflict(
        "Conversations can only be started with identified customers",
      );
    if (
      target.blockedAt ||
      !(realEmail(target.contactEmail) ?? realEmail(target.email))
    )
      throw conflict("This customer has no address to mail the message to");
    const product = body.productId
      ? await productById(db, body.productId)
      : undefined;
    const [created] = await db
      .insert(conversations)
      .values({
        visitorPrincipalId: body.targetPrincipalId,
        productId: product?.id,
        assignedTeamId: product?.teamId,
        // Kaneo's inbound mail threads only into email conversations; the source promotes a
        // messenger thread to email when the customer replies by mail.
        channel: "email",
        // The composer owns the thread from the start.
        assignedAgentPrincipalId: actor.principalId,
        status: "open",
        subject: body.subject ?? preview(body.content),
      })
      .returning();
    const messageId = await insertReply(db, actor, created!, body.content);
    return {
      conversation: await loadConversation(db, created!.id),
      message: await loadMessage(db, actor, messageId),
    };
  },
});

const counts = defineQuillsRoute({
  method: "get",
  path: "/inbox/assistant-counts",
  operationId: "fetchQuillsAssistantInboxCounts",
  summary: "Count the conversations in each assistant inbox bucket",
  description:
    "Counts the conversations in each assistant inbox bucket, by the status of the customer agent's involvements: resolved, escalated to a teammate, or still handled by the agent. A conversation counts once per bucket, and can count in more than one bucket when it has several involvements. As in the inbox list, test customers' conversations and conversations ended as spam aren't counted. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  response: z.object({
    resolved: z.number().openapi({
      description:
        "Number of conversations with an involvement that the agent resolved: confirmed by the customer (`resolved_confirmed`) or assumed after the customer went quiet following an answer (`resolved_assumed`).",
      example: 42,
    }),
    escalated: z.number().openapi({
      description:
        "Number of conversations with an involvement that the agent handed off to a teammate (`handed_off`).",
      example: 7,
    }),
    pending: z.number().openapi({
      description:
        "Number of conversations with an involvement that the agent is still handling (`active`).",
      example: 3,
    }),
  }),
  responseDescription: "Counts",
  handler: async ({ db, workspaceId, actor, actions }) => {
    const teams = await resolveAllowedTeamIds(db, workspaceId, actor, actions);
    const bucket = (
      statuses: readonly (typeof ASSISTANT_INVOLVEMENT_STATUSES)[number][],
    ) =>
      sql<number>`count(distinct ${assistantInvolvements.conversationId}) filter (where ${inArray(assistantInvolvements.status, [...statuses])})::int`;
    const [row] = await db
      .select({
        resolved: bucket(BUCKETS.resolved),
        escalated: bucket(BUCKETS.escalated),
        pending: bucket(BUCKETS.pending),
      })
      .from(assistantInvolvements)
      .innerJoin(
        conversations,
        eq(conversations.id, assistantInvolvements.conversationId),
      )
      .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
      .where(
        and(
          realConversation,
          notArchived,
          notSpam,
          conversationVisibilitySql(actor.principalId),
          teams ? inArray(conversations.assignedTeamId, teams) : undefined,
        ),
      );
    // An aggregate with no GROUP BY returns one row.
    return row!;
  },
});

const activity = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/assistant-activity",
  operationId: "getQuillsConversationAssistantActivity",
  summary: "Get the customer agent's activity on a conversation",
  description:
    "Returns the customer agent's latest involvement in the conversation (the most recently created): its outcome, handoff reason, cited sources, rating and the time of its last answer. `activity` is null when the agent never took part. The inbox mailbox and team scope apply. A cited post that the caller couldn't see in a post list (deleted, or on a board hidden from the caller) is left out, as is a malformed stored source; then at most 50 sources are returned. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  params: conversationParams,
  load: loadProjects,
  response: z.object({
    activity: z
      .object({
        answering: z.boolean().openapi({
          description:
            "A visitor message is queued or currently being answered.",
          example: true,
        }),
        outcome: z.enum(ASSISTANT_INVOLVEMENT_STATUSES).openapi({
          description:
            "Status of the involvement. `active`: the agent is still handling the conversation. `handed_off`: it handed the conversation to a teammate. `resolved_confirmed`: the customer confirmed the issue was resolved. `resolved_assumed`: resolved because the customer went quiet after a real answer. `abandoned`: ended with no resolution or handoff.",
          example: "handed_off",
        }),
        handoffReason: z.string().nullable().openapi({
          description:
            "Why the agent handed off: `explicit_request`, `frustration`, `repetition`, `low_confidence`, `capability_limit`, `safety`, `system_error` (a turn failed before the model answered) or `awaiting_confirmation` (the customer asked for an action that a teammate has to confirm). Null when it didn't hand off.",
          example: "explicit_request",
        }),
        sources: z
          .array(
            z.object({
              type: z.string().openapi({
                description:
                  "Kind of source: `article`, `post`, `snippet`, `summary`, `ticket`, `changelog`, `document` or `webpage`.",
                example: "article",
              }),
              id: z.string().openapi({
                description: "ID of the cited record, as stored.",
                example: "article_01m8rzgvbkeh787ggqabcer0dp",
              }),
              title: z.string().openapi({
                description: "Title of the source. Empty when none was stored.",
                example: "Reset your password",
              }),
              url: z.string().openapi({
                description: "Link to the source. Empty when none was stored.",
                example:
                  "https://help.example.com/articles/reset-your-password",
              }),
            }),
          )
          .openapi({
            description:
              "Sources the agent cited, in stored order, up to 50. Empty when it cited none.",
          }),
        rating: z.number().nullable().openapi({
          description:
            "Customer satisfaction rating recorded on the involvement. Null when not rated.",
          example: 4,
        }),
        answeredAt: nullableResponseTimestamp.openapi({
          description:
            "Time of the agent's last substantive answer, in ISO 8601 UTC. Null when it hasn't answered.",
          example: "2026-03-14T09:12:30.000Z",
        }),
      })
      .nullable()
      .openapi({
        description:
          "The latest involvement. Null when the customer agent never took part in the conversation.",
      }),
  }),
  responseDescription: "The latest involvement, or null",
  errors: {
    404: "Conversation not found",
    409: "Not returned by this route",
  },
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    params,
    loaded: projects,
  }) => {
    const conversation = await findConversation(db, params.conversationId);
    assertTeamVisible(
      await resolveAllowedTeamIds(db, workspaceId, actor, actions),
      conversation.assignedTeamId,
      "Conversation",
    );
    const latest = await latestInvolvement(db, conversation.id);
    if (!latest) return { activity: null };
    const stored = (
      Array.isArray(latest.sources) ? (latest.sources as unknown[]) : []
    ).flatMap((raw) => {
      const parsed = storedSource.safeParse(raw);
      return parsed.success ? [parsed.data] : [];
    });
    // A malformed post ID is left out, never cast.
    const postIds = stored.flatMap((source) =>
      source.type === "post" && isTypeId(source.id, "post") ? [source.id] : [],
    );
    const visible = new Set<string>(
      postIds.length
        ? (
            await db
              .select({ id: posts.id })
              .from(posts)
              .where(and(inArray(posts.id, postIds), visiblePost(projects)))
          ).map((row) => row.id)
        : [],
    );
    return {
      activity: {
        outcome: latest.status,
        handoffReason: latest.handoffReason,
        answering: latest.pendingMessageId !== null,
        rating: latest.rating,
        answeredAt: latest.lastAssistantAnswerAt,
        // Visibility first, then the bound.
        sources: stored
          .filter((source) => source.type !== "post" || visible.has(source.id))
          .slice(0, MAX_SOURCES)
          .map((source) => ({
            ...source,
            title: source.title ?? "",
            url: source.url ?? "",
          })),
      },
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...start)
  .openapi(...counts)
  .openapi(...activity);
