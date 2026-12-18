import { productRoute } from "../../products/model";
import { and, desc, eq, isNull } from "drizzle-orm";
import { apiRouter, z } from "../../../openapi";
import { conversations } from "../../../database/quills/schema/conversation";
import { confirmWidgetAuthor } from "../../framework/audience";
import { defineQuillsRoute, type Database } from "../../framework/define-route";
import { httpUrl } from "../../portal/feedback/viewer";
import { insertReply } from "../../support/conversation-ops";
import { conflict, type PrincipalId } from "../../support/customer/model";
import { authorizeWrite, reserveWrite, writeBody } from "./write-auth";

async function widgetThread(
  db: Database,
  visitor: PrincipalId,
  subject: string,
  destination?: Awaited<ReturnType<typeof productRoute>>,
) {
  const [existing] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.visitorPrincipalId, visitor),
        eq(conversations.status, "open"),
        eq(conversations.channel, "messenger"),
        eq(conversations.source, "widget"),
        eq(conversations.visibility, "shared"),
        destination?.teamId
          ? eq(conversations.assignedTeamId, destination.teamId)
          : isNull(conversations.assignedTeamId),
        destination
          ? eq(conversations.productId, destination.id)
          : isNull(conversations.productId),
        isNull(conversations.archivedAt),
        isNull(conversations.endReason),
      ),
    )
    .orderBy(desc(conversations.lastMessageAt), desc(conversations.id))
    .limit(1)
    .for("update");
  if (existing) return { thread: existing, created: false };
  const [thread] = await db
    .insert(conversations)
    .values({
      visitorPrincipalId: visitor,
      productId: destination?.id,
      assignedTeamId: destination?.teamId,
      channel: "messenger",
      source: "widget",
      subject: subject.slice(0, 140),
    })
    .returning();
  return { thread: thread!, created: true };
}

const write = defineQuillsRoute({
  audience: "widget",
  method: "post",
  path: "/widget/write",
  operationId: "writeQuillsWidgetMessage",
  summary: "Deliver a signed teammate message",
  description:
    "Requires the identified visitor's widget bearer and a fresh, single-use HS256 authorization from the host server. Posts as a current teammate with reply access in the visitor's open shared messenger thread, or starts one. Records conversation.created or message.created. Limited to five messages per visitor and 120 attempts per client IP per workspace every ten minutes.",
  action: "create",
  rateLimit: { limit: 120, windowSeconds: 600 },
  body: writeBody,
  response: z.object({
    conversationId: z.string().openapi({
      description: "The visitor's messenger thread.",
      example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
    }),
    messageId: z.string().openapi({
      description: "ID of the posted message.",
      example: "conversation_msg_01m8rzbs0tfk1asn07n6kkzr8g",
    }),
    created: z.boolean().openapi({
      description: "Whether the call opened a new thread.",
      example: true,
    }),
    name: z
      .string()
      .nullable()
      .openapi({ description: "Teammate display name.", example: "Sam Lee" }),
    avatarUrl: z.string().nullable().openapi({
      description: "Public teammate avatar.",
      example: "https://cdn.example.com/sam.png",
    }),
  }),
  responseDescription: "The posted message and its visible author",
  errors: {
    403: "Invalid signature, visitor or author",
    404: "Messenger disabled",
    409: "Write already used or caller changed",
  },
  prepare: async (input) => (await authorizeWrite(input)).userId,
  call: confirmWidgetAuthor,
  event: (_input, result) =>
    result.created
      ? {
          type: "conversation.created",
          entityType: "conversation",
          entityId: result.conversationId,
          payload: {
            messageId: result.messageId,
            conversationId: result.conversationId,
          },
        }
      : {
          type: "message.created",
          entityType: "conversation_message",
          entityId: result.messageId,
          payload: {
            messageId: result.messageId,
            conversationId: result.conversationId,
          },
        },
  handler: async (input) => {
    const { db, body, workspaceId, called } = input;
    const { userId, visitor, name, avatar, nonce } =
      await authorizeWrite(input);
    if (userId !== called) throw conflict("Widget author changed");
    await reserveWrite(db, visitor, nonce);
    const { thread, created } = await widgetThread(
      db,
      visitor,
      body.body,
      body.product ? await productRoute(db, body.product) : undefined,
    );
    const messageId = await insertReply(
      db,
      { userId, workspaceId, principalId: body.teammateId },
      thread,
      body.body,
    );
    return {
      conversationId: thread.id,
      messageId,
      created,
      name,
      avatarUrl: httpUrl(avatar),
    };
  },
});
export default apiRouter().openapi(...write);
