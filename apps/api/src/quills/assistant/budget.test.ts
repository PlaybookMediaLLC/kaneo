import { afterEach, describe, expect, it } from "vite-plus/test";
import { sealCredentials } from "../framework/integration-config";
import {
  hasActiveByokProviderSecrets,
  resolveWorkspaceAiConfig,
  tokenCeiling,
} from "./budget";
import { loadTopConversations } from "./budget-routes";
import { budgetResponse } from "./budget-routes-schema";

describe("tokenCeiling", () => {
  it("counts text bytes and a fixed bound per image", () => {
    const text = tokenCeiling([{ role: "user", content: "héllo" }], 100);
    const parts = tokenCeiling(
      [
        {
          role: "user",
          content: [
            { type: "text", text: "héllo" },
            {
              type: "image_url",
              image_url: { url: "data:image/png;base64,x" },
            },
          ],
        },
      ],
      100,
    );
    expect(text).toBe(100 + 8 + 6);
    expect(parts).toBe(text + 5_000);
  });
});

describe("resolveWorkspaceAiConfig BYOK flag", () => {
  const prevUrl = process.env.QUILLS_AI_BASE_URL;
  const prevModel = process.env.QUILLS_AI_MODEL;
  const prevKey = process.env.QUILLS_AI_API_KEY;
  const prevEnc = process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY;

  afterEach(() => {
    const restore = (k: string, v: string | undefined) => {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    };
    restore("QUILLS_AI_BASE_URL", prevUrl);
    restore("QUILLS_AI_MODEL", prevModel);
    restore("QUILLS_AI_API_KEY", prevKey);
    restore("NOTIFICATION_SECRET_ENCRYPTION_KEY", prevEnc);
  });

  const fakeDb = (providerSecrets: string | null) =>
    ({
      select: () => ({
        from: () => ({
          limit: async () => [{ providerSecrets }],
        }),
      }),
    }) as never;

  it("returns isByok: false when using instance default AI config", async () => {
    process.env.QUILLS_AI_BASE_URL = "https://api.example.invalid/v1";
    process.env.QUILLS_AI_MODEL = "gpt-4o-mini";
    process.env.QUILLS_AI_API_KEY = "sk-instance";

    const resolved = await resolveWorkspaceAiConfig(fakeDb(null));
    expect(resolved).not.toBeNull();
    expect(resolved?.isByok).toBe(false);
    expect(resolved?.apiKey).toBe("sk-instance");
    expect(hasActiveByokProviderSecrets(null)).toBe(false);
  });

  it("returns isByok: true when workspace BYOK credentials are active even without instance defaults", async () => {
    delete process.env.QUILLS_AI_BASE_URL;
    delete process.env.QUILLS_AI_MODEL;
    delete process.env.QUILLS_AI_API_KEY;
    process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY = "test-byok-encryption-key";

    const rawSecrets = JSON.stringify({
      providerName: "openai",
      baseUrl: "https://api.openai.com/v1",
      chatModel: "gpt-4o",
      sealedApiKey: sealCredentials({ apiKey: "sk-workspace-byok" }),
    });

    const resolved = await resolveWorkspaceAiConfig(fakeDb(rawSecrets));
    expect(resolved).not.toBeNull();
    expect(resolved?.isByok).toBe(true);
    expect(resolved?.apiKey).toBe("sk-workspace-byok");
    expect(resolved?.model).toBe("gpt-4o");
    expect(hasActiveByokProviderSecrets(rawSecrets)).toBe(true);
  });
});

describe("loadTopConversations", () => {
  it("attaches conversation subjects (with lastMessagePreview fallback) to top spend rows", async () => {
    let selectCount = 0;
    const fakeDb = {
      select: () => {
        selectCount += 1;
        if (selectCount === 1) {
          return {
            from: () => ({
              where: () => ({
                groupBy: () => ({
                  orderBy: () => ({
                    limit: async () => [
                      {
                        conversationId: "conversation_01a",
                        calls: 5,
                        totalTokens: 12_000,
                        spendUsd: "0.085000",
                      },
                      {
                        conversationId: "conversation_01b",
                        calls: 3,
                        totalTokens: 6_500,
                        spendUsd: "0.042000",
                      },
                      {
                        conversationId: "conversation_01c",
                        calls: 1,
                        totalTokens: 1_200,
                        spendUsd: "0.009000",
                      },
                    ],
                  }),
                }),
              }),
            }),
          };
        }
        return {
          from: () => ({
            where: async () => [
              {
                id: "conversation_01a",
                subject: "Billing refund request",
                lastMessagePreview: "Can we get a refund?",
              },
              {
                id: "conversation_01b",
                subject: null,
                lastMessagePreview: "How do I configure SAML SSO?",
              },
            ],
          }),
        };
      },
    } as never;

    const top = await loadTopConversations(
      fakeDb,
      new Date("2026-12-01T00:00:00.000Z"),
    );

    expect(top).toEqual([
      {
        conversationId: "conversation_01a",
        subject: "Billing refund request",
        calls: 5,
        totalTokens: 12_000,
        spendUsd: 0.085,
      },
      {
        conversationId: "conversation_01b",
        subject: "How do I configure SAML SSO?",
        calls: 3,
        totalTokens: 6_500,
        spendUsd: 0.042,
      },
      {
        conversationId: "conversation_01c",
        subject: null,
        calls: 1,
        totalTokens: 1_200,
        spendUsd: 0.009,
      },
    ]);
    expect(
      budgetResponse.shape.usage.shape.topConversations.safeParse(top).success,
    ).toBe(true);
  });
});
