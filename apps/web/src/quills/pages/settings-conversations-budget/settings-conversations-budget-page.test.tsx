import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { deleteAssistantProviderKeysFixture } from "../../api/team/delete-assistant-provider-keys.fixture";
import { getAssistantBudgetFixture } from "../../api/team/get-assistant-budget.fixture";
import { setAssistantProviderKeysFixture } from "../../api/team/set-assistant-provider-keys.fixture";
import { updateAssistantBudgetFixture } from "../../api/team/update-assistant-budget.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { SettingsConversationsBudgetPage } from "./settings-conversations-budget-page";

const budgetData = getAssistantBudgetFixture.ok({
  config: {
    dailyCapUsd: 10,
    monthlyCapUsd: 250,
    monthlyTokenCap: 500000,
    alertThresholdPercent: 80,
    degradeBehavior: "draft_mode",
    cheaperModel: null,
  },
  usage: {
    dailySpendUsd: 2.5,
    monthlySpendUsd: 40,
    monthlyTokens: 120000,
    projectedMonthlySpendUsd: 120,
    usagePercent: 16,
    alertTriggered: false,
    degradedMode: "normal",
    reason: null,
    byStep: [
      {
        step: "agent_reply",
        calls: 20,
        totalTokens: 120000,
        spendUsd: 40,
      },
    ],
    topConversations: [
      {
        conversationId: "conv-1",
        subject: null,
        calls: 4,
        totalTokens: 15000,
        spendUsd: 5.5,
      },
    ],
  },
  provider: {
    hasCustomKey: false,
    providerName: null,
    baseUrl: null,
    chatModel: null,
    embeddingModel: null,
  },
});

let api: ReturnType<typeof mockApi>;

describe("SettingsConversationsBudgetPage", () => {
  describePageContract(meta, SettingsConversationsBudgetPage, {
    loading: { prepare: () => mockApi().defer(() => undefined) },
    failed: { prepare: () => mockApi().fail() },
    ready: {
      prepare: () => mockApi().reply(budgetData),
      assert: async (view) => {
        expect(await view.findByText("$2.50")).toBeInTheDocument();
        expect(view.getByLabelText("Daily spend cap (USD)")).toHaveValue(10);
      },
    },
    done: {
      prepare: () => {
        api = mockApi();
        api.reply(budgetData);
        api.reply(
          updateAssistantBudgetFixture.ok({
            config: { ...budgetData.config, dailyCapUsd: 25 },
          }),
        );
        api.reply({
          ...budgetData,
          config: { ...budgetData.config, dailyCapUsd: 25 },
        });
      },
      act: async (view) => {
        const input = await view.findByLabelText("Daily spend cap (USD)");
        fireEvent.change(input, { target: { value: "25" } });
        fireEvent.click(view.getByRole("button", { name: "Save" }));
      },
      assert: async () => {
        await waitFor(() =>
          expect(api.calls("updateQuillsAssistantBudget")).toHaveLength(1),
        );
        expect(
          await api.calls("updateQuillsAssistantBudget")[0]!.json(),
        ).toMatchObject({ dailyCapUsd: 25, alertThresholdPercent: 80 });
      },
    },
  });

  it("saves and removes custom BYOK provider keys", async () => {
    api = mockApi();
    api.reply(budgetData);
    api.reply(
      setAssistantProviderKeysFixture.ok({
        provider: {
          hasCustomKey: true,
          providerName: "OpenAI",
          baseUrl: null,
          chatModel: "gpt-4o",
          embeddingModel: null,
        },
      }),
    );
    api.reply({
      ...budgetData,
      provider: {
        hasCustomKey: true,
        providerName: "OpenAI",
        baseUrl: null,
        chatModel: "gpt-4o",
        embeddingModel: null,
      },
    });
    api.reply(deleteAssistantProviderKeysFixture.ok());
    api.reply(budgetData);

    const view = renderPage(SettingsConversationsBudgetPage, meta);
    fireEvent.change(await view.findByLabelText("Provider name"), {
      target: { value: "OpenAI" },
    });
    fireEvent.change(view.getByLabelText("API key (write-only)"), {
      target: { value: "sk-test-1234567890" },
    });
    fireEvent.change(view.getByLabelText("Chat model (optional)"), {
      target: { value: "gpt-4o" },
    });
    fireEvent.click(view.getByRole("button", { name: "Save provider key" }));

    await waitFor(() =>
      expect(api.calls("setQuillsAssistantProviderKeys")).toHaveLength(1),
    );
    expect(
      await api.calls("setQuillsAssistantProviderKeys")[0]!.json(),
    ).toEqual({
      providerName: "OpenAI",
      apiKey: "sk-test-1234567890",
      chatModel: "gpt-4o",
    });

    fireEvent.click(await view.findByRole("button", { name: "Remove key" }));
    const dialogButtons = await view.findAllByRole("button", {
      name: "Remove key",
    });
    fireEvent.click(dialogButtons.at(-1)!);

    await waitFor(() =>
      expect(api.calls("deleteQuillsAssistantProviderKeys")).toHaveLength(1),
    );
  });
});
