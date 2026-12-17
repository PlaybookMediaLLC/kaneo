import { eq, and, inArray, exists, sql } from "drizzle-orm";
import {
  assistantInvolvements as involvement,
  type AssistantInvolvementStatus,
} from "../../database/quills/schema/assistant";
import { conversations } from "../../database/quills/schema/conversation";
import type { Database } from "../framework/define-route";

/** The assistant inbox buckets, by involvement status (the source's AI_INBOX_BUCKETS). */
export const BUCKETS = {
  resolved: ["resolved_confirmed", "resolved_assumed"],
  escalated: ["handed_off"],
  pending: ["active"],
} as const;

export const assistantStatus = sql<AssistantInvolvementStatus | null>`(
  select ${involvement.status} from ${involvement} where ${involvement.conversationId}=${conversations.id}
  order by ${involvement.createdAt} desc, ${involvement.id} desc limit 1
)`;

export function inAssistantBucket(
  db: Database,
  bucket: keyof typeof BUCKETS | "all",
) {
  return exists(
    db
      .select({ id: involvement.id })
      .from(involvement)
      .where(
        and(
          eq(involvement.conversationId, conversations.id),
          bucket === "all"
            ? undefined
            : inArray(involvement.status, [...BUCKETS[bucket]]),
        ),
      ),
  );
}
