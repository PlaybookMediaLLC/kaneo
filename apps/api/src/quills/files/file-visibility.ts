import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import {
  conversationDraftFiles,
  conversationDrafts,
} from "../../database/quills/schema/email-mailboxes";
import type { files } from "../../database/quills/schema/files";
import { tickets } from "../../database/quills/schema/tickets";
import type { Database } from "../framework/define-route";
import { assertTeamVisible } from "../support/team-scope";
import { assertConversationVisible } from "../support/visibility";

async function assertMessageFileVisible(
  db: Database,
  messageId: NonNullable<typeof files.$inferSelect.messageId>,
  actorPrincipalId: TypeId<"principal">,
  allowedTeams: readonly TypeId<"team">[] | null,
) {
  const [msg] = await db
    .select({
      conversationId: conversationMessages.conversationId,
      ticketId: conversationMessages.ticketId,
      sendStatus: conversationMessages.sendStatus,
    })
    .from(conversationMessages)
    .where(eq(conversationMessages.id, messageId))
    .limit(1);
  if (!msg) throw new HTTPException(404, { message: "File not found" });
  if (msg.conversationId) {
    const [conv] = await db
      .select({
        id: conversations.id,
        visibility: conversations.visibility,
        ownerPrincipalId: conversations.ownerPrincipalId,
        assignedTeamId: conversations.assignedTeamId,
      })
      .from(conversations)
      .where(eq(conversations.id, msg.conversationId))
      .limit(1);
    if (!conv) throw new HTTPException(404, { message: "File not found" });
    await assertConversationVisible(
      db,
      conv,
      { principalId: actorPrincipalId },
      { kind: "File" },
    );
    if (allowedTeams === null) return;
    if (msg.sendStatus !== "sent") {
      throw new HTTPException(404, { message: "File not found" });
    }
    assertTeamVisible(allowedTeams, conv.assignedTeamId ?? null, "File");
    return;
  }
  if (allowedTeams === null) return;
  if (msg.sendStatus !== "sent") {
    throw new HTTPException(404, { message: "File not found" });
  }
  if (msg.ticketId) {
    const [ticket] = await db
      .select({ assignedTeamId: tickets.assigneeTeamId })
      .from(tickets)
      .where(eq(tickets.id, msg.ticketId))
      .limit(1);
    assertTeamVisible(allowedTeams, ticket?.assignedTeamId ?? null, "File");
  }
}

async function assertDraftFileVisible(
  db: Database,
  fileId: TypeId<"file">,
  actorPrincipalId: TypeId<"principal">,
  allowedTeams: readonly TypeId<"team">[] | null,
) {
  const [draftLink] = await db
    .select({
      id: conversations.id,
      visibility: conversations.visibility,
      ownerPrincipalId: conversations.ownerPrincipalId,
      assignedTeamId: conversations.assignedTeamId,
    })
    .from(conversationDraftFiles)
    .innerJoin(
      conversationDrafts,
      eq(conversationDrafts.id, conversationDraftFiles.draftId),
    )
    .innerJoin(
      conversations,
      eq(conversations.id, conversationDrafts.conversationId),
    )
    .where(eq(conversationDraftFiles.fileId, fileId))
    .limit(1);
  if (!draftLink) return false;
  await assertConversationVisible(db, draftLink, {
    principalId: actorPrincipalId,
  });
  assertTeamVisible(allowedTeams, draftLink.assignedTeamId, "File");
  return true;
}

export async function assertFileVisible(
  db: Database,
  row: {
    id: TypeId<"file">;
    messageId: typeof files.$inferSelect.messageId;
    postId: typeof files.$inferSelect.postId;
    commentId: typeof files.$inferSelect.commentId;
    uploadedById: typeof files.$inferSelect.uploadedById;
  },
  actorPrincipalId: TypeId<"principal">,
  allowedTeams: readonly TypeId<"team">[] | null,
) {
  if (row.messageId) {
    await assertMessageFileVisible(
      db,
      row.messageId,
      actorPrincipalId,
      allowedTeams,
    );
    return;
  }
  if (
    await assertDraftFileVisible(db, row.id, actorPrincipalId, allowedTeams)
  ) {
    return;
  }
  if (!row.postId && !row.commentId && row.uploadedById !== actorPrincipalId) {
    throw new HTTPException(404, { message: "File not found" });
  }
}
