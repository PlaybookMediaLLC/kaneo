import { createId } from "@kaneo/ids";
import { desc, eq, sql } from "drizzle-orm";
import type { Database, QuillsActor } from "../../../database/quills/client";
import { agentDeclineTopics } from "../../../database/quills/schema/agent-guardrails";
import { agentSkills } from "../../../database/quills/schema/agent-skills";
import { aiUsageLog } from "../../../database/quills/schema/ai-usage-log";
import { assistantInvolvements } from "../../../database/quills/schema/assistant";
import { assistantGuidanceRules } from "../../../database/quills/schema/assistant-guidance";
import { assistantPendingActions } from "../../../database/quills/schema/assistant-pending-actions";
import { assistantToolCalls } from "../../../database/quills/schema/assistant-tool-calls";
import {
  settings,
  type StoredAssistantConfig,
} from "../../../database/quills/schema/auth";
import { connectors } from "../../../database/quills/schema/connectors";
import { conversations } from "../../../database/quills/schema/conversation";
import {
  SHOWCASE_ASSISTANT_CONFIG,
  SHOWCASE_BUDGET_CONFIG,
  SHOWCASE_CUSTOM_DECLINE_TOPICS,
  SHOWCASE_GUIDANCE_RULES,
  SHOWCASE_SKILLS,
} from "./ai-studio-content";
import { SHOWCASE_CONNECTORS } from "./ai-studio-connectors-content";
import { seedEvalsAndReleases } from "./ai-studio-releases";
import {
  SHOWCASE_PENDING_ACTIONS,
  SHOWCASE_USAGE_LOGS,
} from "./ai-studio-runtime-content";

type ConversationId = typeof conversations.$inferSelect.id;
type InvolvementId = typeof assistantInvolvements.$inferSelect.id;
type SkillRef = { id: typeof agentSkills.$inferSelect.id; name: string };

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

async function seedAssistantSettings(db: Database) {
  const [row] = await db
    .select({ id: settings.id, config: settings.assistantConfig })
    .from(settings)
    .limit(1);
  if (!row) return;
  const existing =
    row.config && typeof row.config === "object" && !Array.isArray(row.config)
      ? { ...row.config }
      : {};
  await db
    .update(settings)
    .set({
      assistantConfig: {
        ...existing,
        ...SHOWCASE_ASSISTANT_CONFIG,
      } as StoredAssistantConfig,
      assistantConfigRevision: sql`${settings.assistantConfigRevision} + 1`,
      assistantBudgetConfig: SHOWCASE_BUDGET_CONFIG,
    })
    .where(eq(settings.id, row.id));
}

async function seedSkillsGuidanceAndTopics(db: Database, actor: QuillsActor) {
  await db
    .insert(agentSkills)
    .values(
      SHOWCASE_SKILLS.map((skill) => ({
        name: skill.name,
        whenToUse: skill.whenToUse,
        instructions: skill.instructions,
        assignments: { ...skill.assignments },
        allowedTools: [...skill.allowedTools],
        enabled: true,
        createdByPrincipalId: actor.principalId,
      })),
    )
    .onConflictDoNothing();

  const existingRules = await db
    .select({ name: assistantGuidanceRules.name })
    .from(assistantGuidanceRules);
  const existingRuleNames = new Set(existingRules.map((row) => row.name));
  const missingRules = SHOWCASE_GUIDANCE_RULES.filter(
    (rule) => !existingRuleNames.has(rule.name),
  );
  if (missingRules.length > 0) {
    await db.insert(assistantGuidanceRules).values(
      missingRules.map((rule, index) => ({
        name: rule.name,
        appliesWhen: rule.appliesWhen,
        instruction: rule.instruction,
        agent: rule.agent,
        enabled: true,
        priority: existingRules.length + index,
        createdById: actor.principalId,
      })),
    );
  }

  await db
    .insert(agentDeclineTopics)
    .values(
      SHOWCASE_CUSTOM_DECLINE_TOPICS.map((topic) => ({
        slug: topic.slug,
        label: topic.label,
        policy: topic.policy,
        examples: [...topic.examples],
        enabled: true,
        isDefault: false,
      })),
    )
    .onConflictDoNothing();

  const [skills, guidanceRules, declineTopics] = await Promise.all([
    db.select({ id: agentSkills.id, name: agentSkills.name }).from(agentSkills),
    db.select({ id: assistantGuidanceRules.id }).from(assistantGuidanceRules),
    db.select().from(agentDeclineTopics),
  ]);
  return { skills, guidanceRules, declineTopics };
}

async function seedConnectors(db: Database, actor: QuillsActor, nowMs: number) {
  const inserted = await db
    .insert(connectors)
    .values(
      SHOWCASE_CONNECTORS.map((connector, index) => ({
        name: connector.name,
        slug: connector.slug,
        url: connector.url,
        authMode: "none" as const,
        secrets: null,
        status: "connected" as const,
        tools: connector.tools,
        toolPolicies: connector.toolPolicies,
        assignments: connector.assignments,
        enabled: true,
        lastSyncedAt: new Date(nowMs - (index + 1) * HOUR_MS),
        lastCallAt: new Date(nowMs - (index + 2) * 2 * HOUR_MS),
        createdByPrincipalId: actor.principalId,
      })),
    )
    .onConflictDoNothing()
    .returning({ id: connectors.id });
  return inserted.length;
}

const INVOLVEMENT_STATUSES = [
  "resolved_confirmed",
  "resolved_confirmed",
  "resolved_assumed",
  "handed_off",
  "active",
  "resolved_confirmed",
] as const;

const SEEDED_TOOL_NAMES = [
  "search_help_center",
  "search_knowledge",
  "search_conversations",
  "add_conversation_tag",
  "search_help_center",
  "add_private_note",
] as const;

async function seedInvolvementsAndToolCalls(
  db: Database,
  actor: QuillsActor,
  conversationIds: ConversationId[],
  nowMs: number,
) {
  if (
    (await db.$count(assistantInvolvements)) > 0 ||
    conversationIds.length === 0
  ) {
    return {
      involvements: 0,
      toolCalls: 0,
      involvementIds: [] as InvolvementId[],
    };
  }
  const involvementIds = INVOLVEMENT_STATUSES.map(() =>
    createId("assistant_involvement"),
  );
  const involvementRows = INVOLVEMENT_STATUSES.map((status, index) => {
    const createdAt = new Date(nowMs - (index + 1) * 8 * HOUR_MS);
    return {
      id: involvementIds[index]!,
      conversationId: conversationIds[index % conversationIds.length]!,
      triggeredBy: "first_touch" as const,
      status,
      handoffReason:
        status === "handed_off" ? ("awaiting_confirmation" as const) : null,
      rating: status === "resolved_confirmed" ? 5 : null,
      lastAssistantAnswerAt: new Date(createdAt.getTime() + 120_000),
      endedAt:
        status === "active" ? null : new Date(createdAt.getTime() + 600_000),
      createdAt,
    };
  });
  await db.insert(assistantInvolvements).values(involvementRows);
  await db.insert(assistantToolCalls).values(
    SEEDED_TOOL_NAMES.map((toolName, index) => ({
      conversationId: conversationIds[index % conversationIds.length]!,
      involvementId: involvementIds[index] ?? null,
      toolName,
      args: { query: "billing refund sso" },
      status: "succeeded" as const,
      resultSummary: "Returned grounded context",
      latencyMs: 240 + index * 95,
      principalId: actor.principalId,
      createdAt: new Date(nowMs - (index + 1) * 6 * HOUR_MS),
    })),
  );
  return {
    involvements: involvementRows.length,
    toolCalls: SEEDED_TOOL_NAMES.length,
    involvementIds,
  };
}

async function seedPendingActions(
  db: Database,
  actor: QuillsActor,
  ctx: {
    conversationIds: ConversationId[];
    involvementIds: InvolvementId[];
    skills: SkillRef[];
    nowMs: number;
  },
) {
  if ((await db.$count(assistantPendingActions)) > 0) return 0;
  const skillByName = new Map(ctx.skills.map((s) => [s.name, s.id]));
  const rows = SHOWCASE_PENDING_ACTIONS.map((item, index) => {
    const conversationId = ctx.conversationIds.length
      ? ctx.conversationIds[index % ctx.conversationIds.length]!
      : null;
    const proposedAt = new Date(ctx.nowMs - item.proposedHoursAgo * HOUR_MS);
    const decidedAt =
      item.decidedHoursAgo !== undefined
        ? new Date(ctx.nowMs - item.decidedHoursAgo * HOUR_MS)
        : null;
    return {
      conversationId,
      involvementId: ctx.involvementIds[index] ?? null,
      toolName: item.toolName,
      args: item.args,
      summary: item.summary,
      previewDiff: item.buildPreview(conversationId),
      procedureId: skillByName.get(item.skillName) ?? null,
      originRole: item.originRole,
      status: item.status,
      proposedAt,
      expiresAt:
        item.status === "proposed"
          ? new Date(ctx.nowMs + 7 * DAY_MS)
          : new Date(proposedAt.getTime() + 15 * 60_000),
      requestedById: actor.principalId,
      decidedById: decidedAt ? actor.principalId : null,
      decidedAt,
      decisionReason: item.decisionReason ?? null,
      idempotencyKey: `seed:ai-studio:action:${index + 1}`,
    };
  });
  await db.insert(assistantPendingActions).values(rows);
  return rows.length;
}

async function seedUsageLogs(
  db: Database,
  conversationIds: ConversationId[],
  guidanceRuleIds: string[],
  nowMs: number,
) {
  if ((await db.$count(aiUsageLog)) > 0) return 0;
  const now = new Date(nowMs);
  const minTimestampMs =
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) + 60_000;
  const rows = SHOWCASE_USAGE_LOGS.map((entry, index) => {
    const createdAtMs = Math.max(
      minTimestampMs + index * 30_000,
      nowMs - entry.hoursAgo * HOUR_MS,
    );
    const appliedRules = guidanceRuleIds.length
      ? [
          guidanceRuleIds[index % guidanceRuleIds.length]!,
          guidanceRuleIds[(index + 2) % guidanceRuleIds.length]!,
        ]
      : [];
    return {
      pipelineStep: entry.pipelineStep,
      callType: "chat_completion",
      model: entry.model,
      conversationId: conversationIds.length
        ? conversationIds[index % conversationIds.length]!
        : null,
      inputTokens: entry.inputTokens,
      outputTokens: entry.outputTokens,
      totalTokens: entry.inputTokens + entry.outputTokens,
      costUsd: entry.costUsd,
      estimatedCostUsd: entry.costUsd,
      durationMs: entry.durationMs,
      retryCount: 0,
      status: entry.status,
      error:
        entry.status === "error" ? "Upstream provider timeout (demo)" : null,
      metadata: {
        byok: false,
        channel: entry.channel,
        runId: `seed-ai-studio-run-${index + 1}`,
        guidanceRuleIds: appliedRules,
      },
      createdAt: new Date(createdAtMs),
    };
  });
  await db.insert(aiUsageLog).values(rows);
  return rows.length;
}

/** Seeds AI Studio settings, skills, guidance rules, guardrails, evals, releases, connectors, approvals, and usage logs. */
export async function seedShowcaseAiStudio(
  db: Database,
  actor: QuillsActor,
): Promise<Record<string, number>> {
  const nowMs = Date.now();
  await seedAssistantSettings(db);
  const { skills, guidanceRules, declineTopics } =
    await seedSkillsGuidanceAndTopics(db, actor);
  const { evalRuns, releases } = await seedEvalsAndReleases(
    db,
    actor,
    declineTopics,
    nowMs,
  );
  const connectorsCount = await seedConnectors(db, actor, nowMs);
  const recentConversations = await db
    .select({ id: conversations.id })
    .from(conversations)
    .orderBy(desc(conversations.createdAt))
    .limit(8);
  const conversationIds = recentConversations.map((row) => row.id);
  const analytics = await seedInvolvementsAndToolCalls(
    db,
    actor,
    conversationIds,
    nowMs,
  );
  const pendingActions = await seedPendingActions(db, actor, {
    conversationIds,
    involvementIds: analytics.involvementIds,
    skills,
    nowMs,
  });
  const usageLogs = await seedUsageLogs(
    db,
    conversationIds,
    guidanceRules.map((r) => r.id),
    nowMs,
  );
  return {
    skills: skills.length,
    guidanceRules: guidanceRules.length,
    declineTopics: declineTopics.length,
    evalRuns,
    releases,
    connectors: connectorsCount,
    pendingActions,
    involvements: analytics.involvements,
    toolCalls: analytics.toolCalls,
    usageLogs,
  };
}
