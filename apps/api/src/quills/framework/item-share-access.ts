import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { ConversationId, PostId, TicketId } from "@kaneo/ids";
import type { Database } from "../../database/quills/client";
import { itemShares } from "../../database/quills/schema/item-shares";

export type QuillsShareableEntityType = "post" | "ticket" | "conversation";

export async function hasQuillsItemShare(
  db: Database,
  kaneoUserId: string,
  entityType: QuillsShareableEntityType,
  entityId: string,
): Promise<boolean> {
  const targetCondition =
    entityType === "post"
      ? eq(itemShares.postId, entityId as PostId)
      : entityType === "ticket"
        ? eq(itemShares.ticketId, entityId as TicketId)
        : eq(itemShares.conversationId, entityId as ConversationId);
  const [row] = await db
    .select({ id: itemShares.id })
    .from(itemShares)
    .where(and(eq(itemShares.kaneoUserId, kaneoUserId), targetCondition))
    .limit(1);
  return Boolean(row);
}

export async function assertQuillsItemShare(
  db: Database,
  kaneoUserId: string,
  entityType: QuillsShareableEntityType,
  entityId: string,
): Promise<void> {
  const shared = await hasQuillsItemShare(
    db,
    kaneoUserId,
    entityType,
    entityId,
  );
  if (!shared) {
    throw new HTTPException(404, { message: "Not found" });
  }
}
