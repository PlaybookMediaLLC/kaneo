import { buildHandoffSummary } from "@quills/ai/customer-agent";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "../framework/define-route";
import {
  assistantInvolvements,
  type AssistantHandoffReason,
  type AssistantInvolvementSource,
} from "../../database/quills/schema/assistant";
import { principal, settings } from "../../database/quills/schema/auth";
import {
  conversations,
  conversationMessages,
} from "../../database/quills/schema/conversation";
import { teams } from "../../database/quills/schema/teams";
import { latestInvolvement } from "./assistant-involvement";
import { readConfig } from "../assistant/settings";
import type { QuillsChange } from "../framework/define-route";
import {
  conflict,
  preview,
  systemNotice,
  type Conversation,
} from "./conversation-model";
import { ensureDefaultTeam } from "./sending-domain-helpers";

export async function assistantPrincipal(db: Database, name: string) {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('quills-assistant'), hashtext(current_setting('quills.workspace_id')))`,
  );
  const [actor] = await db
    .select({ id: principal.id, name: principal.displayName })
    .from(principal)
    .where(
      and(
        eq(principal.type, "service"),
        isNull(principal.userId),
        isNull(principal.kaneoUserId),
        sql`${principal.serviceMetadata}->>'kind' = 'assistant'`,
      ),
    )
    .limit(1);
  if (actor) {
    if (actor.name !== name)
      await db
        .update(principal)
        .set({ displayName: name })
        .where(eq(principal.id, actor.id));
    return actor.id;
  }
  const [created] = await db
    .insert(principal)
    .values({
      type: "service",
      role: "user",
      displayName: name,
      createdAt: new Date(),
      serviceMetadata: { kind: "assistant" },
    })
    .returning({ id: principal.id });
  return created!.id;
}

async function routingTeam(
  db: Database,
  conversation: Conversation,
  configured: Conversation["assignedTeamId"],
) {
  if (conversation.assignedTeamId) return conversation.assignedTeamId;
  if (
    configured &&
    !conversation.assignedAgentPrincipalId &&
    conversation.source === "widget"
  ) {
    const [team] = await db
      .select({ id: teams.id })
      .from(teams)
      .where(and(eq(teams.id, configured), isNull(teams.deletedAt)))
      .limit(1);
    if (team) return team.id;
  }
  return ensureDefaultTeam(db);
}

type Handoff = {
  reason: AssistantHandoffReason;
  attemptedSteps: string[];
  sources?: AssistantInvolvementSource[];
  confidence?: number | null;
};

async function summarize(
  db: Database,
  conversation: Conversation,
  name: string,
  details: Handoff,
) {
  const visitorMsgs = await db
    .select({
      id: conversationMessages.id,
      content: conversationMessages.content,
    })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.conversationId, conversation.id),
        eq(conversationMessages.senderType, "visitor"),
        eq(conversationMessages.isInternal, false),
        isNull(conversationMessages.deletedAt),
      ),
    )
    .orderBy(
      desc(conversationMessages.createdAt),
      desc(conversationMessages.id),
    )
    .limit(50);
  const question = visitorMsgs[0];
  const { extractProvidedFacts } = await import("./conversation-handoff");
  const facts = extractProvidedFacts([...visitorMsgs].reverse());
  const { note } = buildHandoffSummary({
    agentName: name,
    customerQuestion:
      question?.content ?? conversation.subject ?? "Help requested",
    ...details,
    sourcesConsulted: (details.sources ?? []).map(({ id, title, url }) => ({
      id,
      title: title ?? "",
      url: url ?? "",
    })),
  });
  const factBlock = facts.length
    ? `\n\nAlready provided by customer:\n${facts
        .map((f) => `- ${f.kind.replace(/_/g, " ")}: ${f.value}`)
        .join("\n")}`
    : "";
  await systemNotice(db, conversation.id, `${note}${factBlock}`, {
    internal: true,
    event: { kind: "assistant_handoff" },
  });
}

/** Both paths hold the same conversation lock. Only the server picks the team and customer text. */
export async function handoffToTeam(
  db: Database,
  conversation: Conversation,
  details: Handoff,
) {
  const latest = await latestInvolvement(db, conversation.id);
  if (
    latest?.status === "handed_off" ||
    conversation.endReason === "spam" ||
    conversation.endReason === "merged"
  )
    throw conflict("This conversation cannot be handed off again.");
  const [row] = await db
    .select({ config: settings.assistantConfig })
    .from(settings)
    .limit(1);
  const { identity, agent } = readConfig(row!.config);
  const now = new Date();
  const outcome = {
    status: "handed_off" as const,
    handoffReason: details.reason,
    endedAt: now,
    pendingMessageId: null,
    sources: details.sources ?? latest?.sources ?? [],
  };
  if (latest) {
    await db
      .update(assistantInvolvements)
      .set({
        ...outcome,
        ...(latest.status.startsWith("resolved_") && {
          reopenedAfterResolutionAt: now,
        }),
      })
      .where(eq(assistantInvolvements.id, latest.id));
  } else {
    await db.insert(assistantInvolvements).values({
      ...outcome,
      conversationId: conversation.id,
      triggeredBy: "first_touch",
    });
  }
  await summarize(db, conversation, identity.name, {
    ...details,
    sources: outcome.sources,
  });
  return confirmHandoff(
    db,
    conversation,
    identity.name,
    await routingTeam(db, conversation, agent.handoffTeamId),
  );
}

async function confirmHandoff(
  db: Database,
  conversation: Conversation,
  name: string,
  assignedTeamId: Conversation["assignedTeamId"],
) {
  const content = "I've connected you with our team.";
  const [reply] = await db
    .insert(conversationMessages)
    .values({
      conversationId: conversation.id,
      principalId: await assistantPrincipal(db, name),
      senderType: "agent",
      content,
      metadata: { assistantReply: true, assistantHandoff: true },
    })
    .returning({
      id: conversationMessages.id,
      createdAt: conversationMessages.createdAt,
    });
  await db
    .update(conversations)
    .set({
      status: "open",
      assignedTeamId,
      resolvedAt: null,
      snoozedUntil: null,
      archivedAt: null,
      endReason: null,
      autoCloseAt: null,
      solutionOfferedAt: null,
      waitingSince: sql`coalesce(${conversations.waitingSince}, now())`,
      lastMessageAt: reply!.createdAt,
      lastMessagePreview: preview(content),
      updatedAt: reply!.createdAt,
    })
    .where(eq(conversations.id, conversation.id));
  return reply!.id;
}

export function assistantReplyEvent(
  conversationId: string,
  messageId: string,
): QuillsChange {
  return {
    type: "message.created",
    entityType: "conversation_message",
    entityId: messageId,
    payload: { conversationId, source: "assistant" },
  };
}
