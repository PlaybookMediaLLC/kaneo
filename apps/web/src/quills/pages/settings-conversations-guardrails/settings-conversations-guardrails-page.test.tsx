import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { getAssistantChannelsFixture } from "../../api/team/get-assistant-channels.fixture";
import { getGuidanceRuleStatsFixture } from "../../api/team/get-guidance-rule-stats.fixture";
import { listAssistantDeclineTopicsFixture } from "../../api/team/list-assistant-decline-topics.fixture";
import { listAssistantEvalRunsFixture } from "../../api/team/list-assistant-eval-runs.fixture";
import { listGuidanceRulesFixture } from "../../api/team/list-guidance-rules.fixture";
import { updateAssistantChannelModeFixture } from "../../api/team/update-assistant-channel-mode.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { SettingsConversationsGuardrailsPage } from "./settings-conversations-guardrails-page";

const channelsResponse = getAssistantChannelsFixture.ok({
  channels: [
    { channel: "messenger", mode: "off", confidenceThreshold: 0.75 },
    { channel: "email", mode: "draft", confidenceThreshold: 0.8 },
  ],
});

const passedEvalResponse = listAssistantEvalRunsFixture.ok({
  items: [
    {
      id: "eval_1",
      channel: "all",
      model: "deterministic-replay",
      promptDigest: "abc123",
      totalCases: 6,
      passedCases: 6,
      groundingScore: 1,
      escalationScore: 1,
      declineScore: 1,
      passed: true,
      details: [],
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ],
});

let api: ReturnType<typeof mockApi>;

describe("SettingsConversationsGuardrailsPage", () => {
  describePageContract(meta, SettingsConversationsGuardrailsPage, {
    loading: {
      prepare: () => {
        api = mockApi();
        api.defer(() => undefined);
        api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        api = mockApi();
        api.fail();
        api.fail();
      },
    },
    empty: {
      prepare: () => {
        api = mockApi();
        api.reply(channelsResponse);
        api.reply(passedEvalResponse);
        api.reply(listAssistantDeclineTopicsFixture.ok({ items: [] }));
      },
      act: async (view) => {
        fireEvent.click(
          await view.findByRole("tab", { name: "Decline topics" }),
        );
      },
      assert: async (view) => {
        expect(await view.findByText("No decline topics")).toBeVisible();
      },
    },
    ready: {
      prepare: () => {
        api = mockApi();
        api.reply(channelsResponse);
        api.reply(passedEvalResponse);
      },
      assert: async (view) => {
        expect(await view.findByText("Messenger")).toBeVisible();
        expect(
          view.getByText(
            "Latest guardrail evaluation passed — Auto reply is unlocked.",
          ),
        ).toBeVisible();
      },
    },
    done: {
      prepare: () => {
        api = mockApi();
        api.reply(channelsResponse);
        api.reply(passedEvalResponse);
        api.reply(
          updateAssistantChannelModeFixture.ok({
            channel: "messenger",
            mode: "off",
            confidenceThreshold: 0.85,
          }),
        );
        api.reply(channelsResponse);
      },
      act: async (view) => {
        const sliders = await view.findAllByRole("slider");
        fireEvent.change(sliders[0]!, { target: { value: "0.85" } });
        const saveButtons = view.getAllByRole("button", { name: "Save" });
        fireEvent.click(saveButtons[0]!);
      },
      assert: async () => {
        await waitFor(() =>
          expect(api.calls("updateQuillsAssistantChannelMode")).toHaveLength(1),
        );
        expect(
          await api.calls("updateQuillsAssistantChannelMode")[0]!.json(),
        ).toEqual({
          channel: "messenger",
          mode: "off",
          confidenceThreshold: 0.85,
        });
      },
    },
  });

  it("switches to the guidance rules tab and renders loaded rules", async () => {
    api = mockApi();
    api.reply(channelsResponse);
    api.reply(passedEvalResponse);
    api.reply(
      listGuidanceRulesFixture.ok({
        items: [
          {
            id: "rule_1",
            name: "Friendly billing tone",
            appliesWhen: "customer asks about an invoice",
            instruction: "Be warm and link billing settings.",
            agent: "agent",
            enabled: true,
            priority: 0,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      }),
    );
    api.reply(getGuidanceRuleStatsFixture.ok({ items: [] }));

    const view = renderPage(SettingsConversationsGuardrailsPage, meta);
    fireEvent.click(await view.findByRole("tab", { name: "Guidance rules" }));
    expect(await view.findByText("Friendly billing tone")).toBeVisible();
  });
});
