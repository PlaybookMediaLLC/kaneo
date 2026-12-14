import { inArray, isNotNull, sql, sum } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { aiUsageLog } from "../../database/quills/schema/ai-usage-log";
import { settings } from "../../database/quills/schema/auth";
import { conversations } from "../../database/quills/schema/conversation";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  sealCredentials,
  validateWebhookUrl,
} from "../framework/integration-config";
import {
  assistantBudgetConfigSchema,
  checkAiBudget,
  readBudgetConfig,
} from "./budget";
import {
  budgetResponse,
  providerKeysBody,
  providerViewSchema,
  updateBudgetBody,
} from "./budget-routes-schema";

function readProviderView(raw: unknown): z.infer<typeof providerViewSchema> {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  if (!parsed || typeof parsed !== "object") {
    return {
      hasCustomKey: false,
      providerName: null,
      baseUrl: null,
      chatModel: null,
      embeddingModel: null,
    };
  }
  const rec = parsed as Record<string, unknown>;
  return {
    hasCustomKey:
      typeof rec.sealedApiKey === "string" && rec.sealedApiKey.length > 0,
    providerName:
      typeof rec.providerName === "string" ? rec.providerName : null,
    baseUrl: typeof rec.baseUrl === "string" ? rec.baseUrl : null,
    chatModel: typeof rec.chatModel === "string" ? rec.chatModel : null,
    embeddingModel:
      typeof rec.embeddingModel === "string" ? rec.embeddingModel : null,
  };
}

export async function loadTopConversations(db: Database, monthStart: Date) {
  const rows = await db
    .select({
      conversationId: aiUsageLog.conversationId,
      calls: sql<number>`count(*)::int`,
      totalTokens: sql<number>`coalesce(${sum(aiUsageLog.totalTokens)}, 0)::double precision`,
      spendUsd: sql<string>`coalesce(sum(coalesce(${aiUsageLog.costUsd}, ${aiUsageLog.estimatedCostUsd}, 0)), 0)`,
    })
    .from(aiUsageLog)
    .where(
      sql`${aiUsageLog.createdAt} >= ${monthStart} and ${aiUsageLog.status} <> 'reserved' and ${isNotNull(aiUsageLog.conversationId)}`,
    )
    .groupBy(aiUsageLog.conversationId)
    .orderBy(
      sql`coalesce(sum(coalesce(${aiUsageLog.costUsd}, ${aiUsageLog.estimatedCostUsd}, 0)), 0) desc`,
    )
    .limit(20);

  const valid = rows.filter(
    (item): item is typeof item & { conversationId: string } =>
      Boolean(item.conversationId),
  );
  const subjectById = new Map<string, string | null>();
  if (valid.length > 0) {
    const convRows = await db
      .select({
        id: conversations.id,
        subject: conversations.subject,
        lastMessagePreview: conversations.lastMessagePreview,
      })
      .from(conversations)
      .where(
        inArray(
          conversations.id,
          valid.map(
            (item) =>
              item.conversationId as typeof conversations.$inferSelect.id,
          ),
        ),
      );
    for (const conv of convRows) {
      subjectById.set(
        conv.id,
        conv.subject?.trim() || conv.lastMessagePreview?.trim() || null,
      );
    }
  }

  return valid.map((item) => ({
    conversationId: item.conversationId,
    subject: subjectById.get(item.conversationId) ?? null,
    calls: item.calls,
    totalTokens: item.totalTokens,
    spendUsd: Number(item.spendUsd),
  }));
}

const getBudget = defineQuillsRoute({
  method: "get",
  path: "/assistant/budget",
  operationId: "getQuillsAssistantBudget",
  summary: "Get AI spend caps, live usage, projected spend and BYOK status",
  description:
    "Returns the workspace's AI budget settings, this UTC day's and month's spend and tokens, a month-end spend projection at the current daily rate, spend by feature (top 50) and by conversation (top 20), and the BYOK provider settings. Never returns API keys. Spend uses the provider-reported cost when known, otherwise an estimate. Requires the `read` permission.",
  action: "read",
  response: budgetResponse,
  allowKeys: ["monthlyTokenCap", "monthlyTokens", "totalTokens"],
  responseDescription:
    "AI budget configuration, spend telemetry and BYOK status",
  handler: async ({ db }) => {
    const [row] = await db
      .select({
        budgetConfig: settings.assistantBudgetConfig,
        providerSecrets: settings.assistantProviderSecrets,
      })
      .from(settings)
      .limit(1);
    const config = readBudgetConfig(row?.budgetConfig);
    const budget = await checkAiBudget(db);
    const now = new Date();
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const daysInMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0),
    ).getUTCDate();
    const elapsedDays = Math.max(
      1 / 24,
      (now.getTime() - monthStart.getTime()) / 86_400_000,
    );
    const projectedMonthlySpendUsd =
      Math.round((budget.monthlySpendUsd / elapsedDays) * daysInMonth * 10000) /
      10000;

    const byStep = await db
      .select({
        step: aiUsageLog.pipelineStep,
        calls: sql<number>`count(*)::int`,
        totalTokens: sql<number>`coalesce(${sum(aiUsageLog.totalTokens)}, 0)::double precision`,
        spendUsd: sql<string>`coalesce(sum(coalesce(${aiUsageLog.costUsd}, ${aiUsageLog.estimatedCostUsd}, 0)), 0)`,
      })
      .from(aiUsageLog)
      .where(
        sql`${aiUsageLog.createdAt} >= ${monthStart} and ${aiUsageLog.status} <> 'reserved'`,
      )
      .groupBy(aiUsageLog.pipelineStep)
      .orderBy(
        sql`coalesce(sum(coalesce(${aiUsageLog.costUsd}, ${aiUsageLog.estimatedCostUsd}, 0)), 0) desc`,
      )
      .limit(50);

    const topConversations = await loadTopConversations(db, monthStart);

    return {
      config,
      usage: {
        dailySpendUsd: Math.round(budget.dailySpendUsd * 1000000) / 1000000,
        monthlySpendUsd: Math.round(budget.monthlySpendUsd * 1000000) / 1000000,
        monthlyTokens: budget.monthlyTokens,
        projectedMonthlySpendUsd,
        usagePercent: budget.usagePercent,
        alertTriggered: budget.alertTriggered,
        degradedMode: budget.degradedMode,
        reason: budget.reason,
        byStep: byStep.map((item) => ({
          step: item.step,
          calls: item.calls,
          totalTokens: item.totalTokens,
          spendUsd: Number(item.spendUsd),
        })),
        topConversations,
      },
      provider: readProviderView(row?.providerSecrets),
    };
  },
});

const updateBudget = defineQuillsRoute({
  method: "patch",
  path: "/assistant/budget",
  operationId: "updateQuillsAssistantBudget",
  summary: "Update AI spend caps and degradation behavior",
  description:
    "Changes the fields that the request sends and keeps the others. Send null to remove a cap or the cheaper model. At least one field is required. Records a `settings.ai_budget_updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: updateBudgetBody,
  response: z.object({
    config: assistantBudgetConfigSchema.openapi({
      description: "The saved AI budget settings",
    }),
  }),
  responseDescription: "The saved AI budget configuration",
  allowKeys: ["monthlyTokenCap"],
  event: (_input, result) => ({
    type: "settings.ai_budget_updated",
    entityType: "settings",
    entityId: "ai_budget",
    payload: {
      degradeBehavior: result.config.degradeBehavior,
      dailyCapUsd: String(result.config.dailyCapUsd ?? "none"),
      monthlyCapUsd: String(result.config.monthlyCapUsd ?? "none"),
    },
  }),
  handler: async ({ db, body }) => {
    const [row] = await db
      .select({ budgetConfig: settings.assistantBudgetConfig })
      .from(settings)
      .limit(1)
      .for("update");
    const current = readBudgetConfig(row?.budgetConfig);
    const next = assistantBudgetConfigSchema.parse({
      dailyCapUsd:
        body.dailyCapUsd !== undefined ? body.dailyCapUsd : current.dailyCapUsd,
      monthlyCapUsd:
        body.monthlyCapUsd !== undefined
          ? body.monthlyCapUsd
          : current.monthlyCapUsd,
      monthlyTokenCap:
        body.monthlyTokenCap !== undefined
          ? body.monthlyTokenCap
          : current.monthlyTokenCap,
      alertThresholdPercent:
        body.alertThresholdPercent ?? current.alertThresholdPercent,
      degradeBehavior: body.degradeBehavior ?? current.degradeBehavior,
      cheaperModel:
        body.cheaperModel !== undefined
          ? body.cheaperModel
          : current.cheaperModel,
    });
    await db.update(settings).set({ assistantBudgetConfig: next });
    return { config: next };
  },
});

const putProviderKeys = defineQuillsRoute({
  method: "put",
  path: "/assistant/provider-keys",
  operationId: "setQuillsAssistantProviderKeys",
  summary: "Configure workspace BYOK AI provider credentials",
  description:
    "Replaces the workspace's bring-your-own-key AI provider settings. The API key is encrypted with the server's NOTIFICATION_SECRET_ENCRYPTION_KEY and only the ciphertext is stored; it is never returned. Once saved, the customer agent uses this key, URL and models instead of the server defaults; a key it cannot decrypt falls back to the server defaults. Records a `settings.ai_provider_keys_updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: providerKeysBody,
  response: z.object({ provider: providerViewSchema }),
  responseDescription: "Saved BYOK provider metadata (never includes apiKey)",
  errors: {
    400: "baseUrl is not a clean https:// URL, carries credentials, or points to a private or disallowed address",
    409: "The server has no NOTIFICATION_SECRET_ENCRYPTION_KEY, so it cannot store BYOK AI credentials",
  },
  event: ({ body }) => ({
    type: "settings.ai_provider_keys_updated",
    entityType: "settings",
    entityId: "ai_provider_keys",
    payload: { action: "set", providerName: body.providerName },
  }),
  handler: async ({ db, body }) => {
    if (body.baseUrl) {
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(body.baseUrl);
      } catch {
        throw new HTTPException(400, { message: "Invalid provider baseUrl" });
      }
      if (
        parsedUrl.protocol !== "https:" ||
        parsedUrl.username ||
        parsedUrl.password
      ) {
        throw new HTTPException(400, {
          message: "Provider baseUrl must be a clean https:// URL",
        });
      }
      try {
        await validateWebhookUrl(body.baseUrl);
      } catch {
        throw new HTTPException(400, {
          message: "Provider baseUrl is not allowed (SSRF protection)",
        });
      }
    }
    const sealedApiKey = sealCredentials({ apiKey: body.apiKey });
    const stored = {
      providerName: body.providerName,
      baseUrl: body.baseUrl ?? null,
      chatModel: body.chatModel ?? null,
      embeddingModel: body.embeddingModel ?? null,
      sealedApiKey,
      updatedAt: new Date().toISOString(),
    };
    await db.update(settings).set({
      assistantProviderSecrets: JSON.stringify(stored),
    });
    return { provider: readProviderView(stored) };
  },
});

const deleteProviderKeys = defineQuillsRoute({
  method: "delete",
  path: "/assistant/provider-keys",
  operationId: "deleteQuillsAssistantProviderKeys",
  summary: "Remove workspace BYOK AI provider credentials",
  description:
    "Deletes the stored BYOK provider settings and encrypted key; the customer agent goes back to the server defaults. Succeeds when nothing is stored. Records a `settings.ai_provider_keys_updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({ provider: providerViewSchema }),
  responseDescription: "The cleared BYOK provider settings",
  event: () => ({
    type: "settings.ai_provider_keys_updated",
    entityType: "settings",
    entityId: "ai_provider_keys",
    payload: { action: "deleted" },
  }),
  handler: async ({ db }) => {
    await db.update(settings).set({ assistantProviderSecrets: null });
    return { provider: readProviderView(null) };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getBudget)
  .openapi(...updateBudget)
  .openapi(...putProviderKeys)
  .openapi(...deleteProviderKeys);
