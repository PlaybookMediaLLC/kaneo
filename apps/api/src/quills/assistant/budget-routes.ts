import { isNotNull, sql, sum } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { aiUsageLog } from "../../database/quills/schema/ai-usage-log";
import { settings } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import {
  credentialText,
  sealCredentials,
  validateWebhookUrl,
} from "../framework/integration-config";
import {
  assistantBudgetConfigSchema,
  BUDGET_DEGRADE_BEHAVIORS,
  checkAiBudget,
  readBudgetConfig,
} from "./budget";

const providerViewSchema = z
  .object({
    hasCustomKey: z.boolean().openapi({
      description:
        "Whether the workspace stores its own (BYOK) provider API key. The key itself is never returned.",
      example: true,
    }),
    providerName: z.string().nullable().openapi({
      description:
        "Display name of the BYOK provider. Null when no BYOK credentials are stored.",
      example: "OpenAI",
    }),
    baseUrl: z.string().nullable().openapi({
      description:
        "HTTPS base URL of the provider's OpenAI-compatible API. Null: the server's default provider URL.",
      example: "https://api.openai.com/v1",
    }),
    chatModel: z.string().nullable().openapi({
      description:
        "Chat model used with the BYOK key. Null: the server's default model.",
      example: "gpt-4o",
    }),
    embeddingModel: z.string().nullable().openapi({
      description:
        "Embedding model used with the BYOK key. Null: the server's default embedding model.",
      example: "text-embedding-3-small",
    }),
  })
  .openapi({
    description:
      "The workspace's bring-your-own-key (BYOK) AI provider settings, without the API key",
  });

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

const getBudget = defineQuillsRoute({
  method: "get",
  path: "/assistant/budget",
  operationId: "getQuillsAssistantBudget",
  summary: "Get AI spend caps, live usage, projected spend and BYOK status",
  description:
    "Returns the workspace's AI budget settings, this UTC day's and month's spend and tokens, a month-end spend projection at the current daily rate, spend by feature (top 50) and by conversation (top 20), and the BYOK provider settings. Never returns API keys. Spend uses the provider-reported cost when known, otherwise an estimate. Requires the `read` permission.",
  action: "read",
  response: z.object({
    config: assistantBudgetConfigSchema.openapi({
      description: "The workspace's AI budget settings",
    }),
    usage: z
      .object({
        dailySpendUsd: z.number().openapi({
          description:
            "AI spend since the start of the current UTC day, in US dollars, including calls reserved in the last 5 minutes",
          example: 1.284512,
        }),
        monthlySpendUsd: z.number().openapi({
          description:
            "AI spend since the start of the current UTC month, in US dollars, including calls reserved in the last 5 minutes",
          example: 42.06713,
        }),
        monthlyTokens: z.number().openapi({
          description:
            "Input plus output tokens used since the start of the current UTC month",
          example: 8450210,
        }),
        projectedMonthlySpendUsd: z.number().openapi({
          description:
            "Month-end spend in US dollars if the month continues at its average daily rate so far",
          example: 97.5,
        }),
        usagePercent: z.number().openapi({
          description:
            "Usage of the closest cap as a percentage (0 to 100 or more), rounded to one decimal. 0 when no cap is set.",
          example: 42.1,
        }),
        alertTriggered: z.boolean().openapi({
          description:
            "Whether `usagePercent` reached the configured `alertThresholdPercent`. Always false when no cap is set.",
          example: false,
        }),
        degradedMode: z.enum(["normal", ...BUDGET_DEGRADE_BEHAVIORS]).openapi({
          description:
            "The behavior in effect now: `normal` while every cap has room, otherwise the configured `degradeBehavior`",
          example: "normal",
        }),
        reason: z.string().nullable().openapi({
          description:
            "The first cap that was reached: `daily_usd_cap_reached`, `monthly_usd_cap_reached` or `monthly_token_cap_reached`. Null while every cap has room.",
          example: null,
        }),
        byStep: z
          .array(
            z.object({
              step: z.string().openapi({
                description: "AI feature (pipeline step) that made the calls",
                example: "customer_agent",
              }),
              calls: z.number().openapi({
                description: "Calls made this month",
                example: 1240,
              }),
              totalTokens: z.number().openapi({
                description: "Input plus output tokens used this month",
                example: 3200400,
              }),
              spendUsd: z.number().openapi({
                description: "Spend this month, in US dollars",
                example: 18.42,
              }),
            }),
          )
          .openapi({
            description:
              "Spend this UTC month by AI feature, highest spend first, at most 50 entries. Reservations are left out.",
          }),
        topConversations: z
          .array(
            z.object({
              conversationId: z.string().openapi({
                description: "Conversation that the AI calls served",
                example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
              }),
              calls: z.number().openapi({
                description: "Calls made this month for the conversation",
                example: 14,
              }),
              totalTokens: z.number().openapi({
                description: "Input plus output tokens used this month",
                example: 48200,
              }),
              spendUsd: z.number().openapi({
                description: "Spend this month, in US dollars",
                example: 0.31,
              }),
            }),
          )
          .openapi({
            description:
              "The 20 conversations with the highest AI spend this UTC month, highest first. Reservations are left out.",
          }),
      })
      .openapi({ description: "Live AI usage against the caps" }),
    provider: providerViewSchema,
  }),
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

    const topConversations = await db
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
        topConversations: topConversations
          .filter((item): item is typeof item & { conversationId: string } =>
            Boolean(item.conversationId),
          )
          .map((item) => ({
            conversationId: item.conversationId,
            calls: item.calls,
            totalTokens: item.totalTokens,
            spendUsd: Number(item.spendUsd),
          })),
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
  body: z
    .object({
      dailyCapUsd: z
        .number()
        .min(0)
        .max(1_000_000)
        .nullable()
        .optional()
        .openapi({
          description:
            "New AI spend cap per UTC day, in US dollars. Null removes the cap; omit to keep it.",
          example: 5,
        }),
      monthlyCapUsd: z
        .number()
        .min(0)
        .max(1_000_000)
        .nullable()
        .optional()
        .openapi({
          description:
            "New AI spend cap per UTC month, in US dollars. Null removes the cap; omit to keep it.",
          example: 100,
        }),
      monthlyTokenCap: z
        .number()
        .int()
        .min(1)
        .max(1_000_000_000_000)
        .nullable()
        .optional()
        .openapi({
          description:
            "New token cap per UTC month. Null removes the cap; omit to keep it.",
          example: 20000000,
        }),
      alertThresholdPercent: z
        .number()
        .int()
        .min(10)
        .max(100)
        .optional()
        .openapi({
          description:
            "New usage percentage at which the budget alert triggers. Omit to keep it.",
          example: 80,
        }),
      degradeBehavior: z.enum(BUDGET_DEGRADE_BEHAVIORS).optional().openapi({
        description:
          "New behavior once a cap is reached: `pause`, `draft_mode` or `cheaper_model`. Omit to keep it.",
        example: "cheaper_model",
      }),
      cheaperModel: z.string().trim().max(120).nullable().optional().openapi({
        description:
          "New model for `cheaper_model` degradation. Null clears it; omit to keep it.",
        example: "gpt-4o-mini",
      }),
    })
    .refine(
      (b) => Object.values(b).some((v) => v !== undefined),
      "Change at least one field",
    ),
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
  body: z.object({
    providerName: z.string().trim().min(1).max(60).openapi({
      description: "Display name of the provider",
      example: "OpenAI",
    }),
    baseUrl: z.url().max(300).optional().openapi({
      description:
        "Base URL of the provider's OpenAI-compatible API. Must be a public https:// URL without credentials. Omit to use the server's default provider URL.",
      example: "https://api.openai.com/v1",
    }),
    apiKey: z.string().min(8).max(400).regex(credentialText).openapi({
      description: "The provider API key. Write-only; stored encrypted.",
      example: "sk-example-0123456789abcdef",
    }),
    chatModel: z.string().trim().min(1).max(120).optional().openapi({
      description:
        "Chat model to use with this key. Omit to use the server's default model.",
      example: "gpt-4o",
    }),
    embeddingModel: z.string().trim().min(1).max(120).optional().openapi({
      description:
        "Embedding model to use with this key. Omit to use the server's default embedding model.",
      example: "text-embedding-3-small",
    }),
  }),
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
