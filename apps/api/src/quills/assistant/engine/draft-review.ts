import { digest } from "../../framework/signed";
import { publicSources } from "./retrieval";
import { eq, sql } from "drizzle-orm";
import type { assistantDraftReplies } from "../../../database/quills/schema/agent-guardrails";
import { assistantInvolvements as involvements } from "../../../database/quills/schema/assistant";
import type { Database } from "../../framework/define-route";
import { assistantPrincipal } from "../../support/assistant-handoff";
import { conflict, findConversation } from "../../support/conversation-model";
import { agentMayReply, customerPolicy, widgetChat } from "./customer-policy";
import {
  lastPublicMessage,
  latestInvolvement,
} from "../../support/assistant-involvement";

type Draft = typeof assistantDraftReplies.$inferSelect;

async function validateSources(
  db: Database,
  draft: Draft,
  question: string,
  knowledge: Parameters<typeof publicSources>[1],
) {
  const evidence = await publicSources(
    db,
    knowledge,
    question,
    null,
    draft.citations.map((cite) => cite.id),
  );
  const valid =
    draft.citations.length > 0 &&
    draft.citations.every((cite) =>
      evidence.some(
        (source) =>
          source.id === cite.id &&
          source.type === cite.type &&
          (source.url ?? "") === cite.url &&
          source.title === cite.title &&
          digest(source.excerpt) === cite.excerptDigest,
      ),
    );
  if (!valid)
    throw conflict("The public knowledge for this draft has changed.");
}

async function approvalPolicy(
  db: Database,
  conversation: Awaited<ReturnType<typeof findConversation>>,
  turnCount: number,
) {
  const policy = await customerPolicy(db, conversation);
  if (!policy || !agentMayReply(conversation) || turnCount >= policy.maxTurns)
    throw conflict("The agent cannot reply to this conversation.");
  return policy;
}

/** The reviewer is recorded on the draft. Widget answers always come from the workspace assistant. */
export async function reviewDraft(
  db: Database,
  draft: Draft,
  approve: boolean,
) {
  const conversation = await findConversation(db, draft.conversationId, true);
  if (!widgetChat(conversation)) return;
  const latest = await latestInvolvement(db, conversation.id);
  if (!draft.triggerMessageId && !latest) return;
  const last = await lastPublicMessage(db, conversation.id);
  if (
    !latest ||
    latest.status !== "active" ||
    latest.pendingMessageId ||
    last?.id !== draft.triggerMessageId
  ) {
    if (approve) throw conflict("This draft is no longer current.");
    return;
  }
  if (!approve) {
    await db
      .update(involvements)
      .set({ status: "abandoned", endedAt: new Date() })
      .where(eq(involvements.id, latest.id));
    return;
  }
  const policy = await approvalPolicy(db, conversation, latest.turnCount);
  await validateSources(db, draft, last.content, policy.config.agent.knowledge);
  await db
    .update(involvements)
    .set({
      turnCount: sql`${involvements.turnCount}+1`,
      lastAssistantAnswerAt: new Date(),
      rating: null,
      sources: draft.citations.map(({ id, type, url, title }) => ({
        id,
        type,
        url,
        title,
      })),
    })
    .where(eq(involvements.id, latest.id));
  return assistantPrincipal(db, policy.config.identity.name);
}
