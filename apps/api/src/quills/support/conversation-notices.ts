import type { ConversationId, PrincipalId } from "@kaneo/ids";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { principal } from "../../database/quills/schema/auth";
import { conversationMessages } from "../../database/quills/schema/conversation";
import type { Database } from "../framework/define-route";

type Metadata = NonNullable<
  (typeof conversationMessages.$inferInsert)["metadata"]
>;
export type SystemEvent = NonNullable<Metadata["systemEvent"]>;

/** An author-less transcript notice. `internal` keeps it on the team side only. */
export async function systemNotice(
  db: Database,
  conversationId: ConversationId,
  content: string,
  options: { internal?: boolean; event?: SystemEvent } = {},
) {
  await db.insert(conversationMessages).values({
    conversationId,
    principalId: null,
    senderType: "system",
    content,
    isInternal: options.internal ?? false,
    metadata: options.event ? { systemEvent: options.event } : null,
  });
}

/** A display name for transcript notices. */
export async function principalName(db: Database, id: PrincipalId) {
  const [row] = await db
    .select({ name: principal.displayName })
    .from(principal)
    .where(eq(principal.id, id));
  return row?.name ?? "A teammate";
}

/** The teammate principals of current workspace members among `ids`. */
export async function currentTeammates(
  db: Database,
  members: readonly string[],
  ids: readonly PrincipalId[],
) {
  if (!ids.length || !members.length) return [];
  return db
    .select({ id: principal.id, name: principal.displayName })
    .from(principal)
    .where(
      and(
        inArray(principal.id, [...ids]),
        isNotNull(principal.kaneoUserId),
        inArray(principal.kaneoUserId, [...members]),
      ),
    );
}

/** The plain-text list preview the inbox shows. */
export const preview = (content: string) =>
  content.length > 140 ? `${content.slice(0, 139)}…` : content;
