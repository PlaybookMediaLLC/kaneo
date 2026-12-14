// Zod request and response schemas, with their OpenAPI metadata, for the AI budget and BYOK provider routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { z } from "../../openapi";
import { credentialText } from "../framework/integration-config";
import {
  assistantBudgetConfigSchema,
  BUDGET_DEGRADE_BEHAVIORS,
} from "./budget";

export const providerViewSchema = z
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

export const budgetResponse = z.object({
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
            subject: z.string().nullable().openapi({
              description:
                "Human-readable subject of the conversation (or its latest message preview when no subject is set), or null if unavailable",
              example: "Billing refund request for annual seats",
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
});

export const updateBudgetBody = z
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
  );

export const providerKeysBody = z.object({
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
});
