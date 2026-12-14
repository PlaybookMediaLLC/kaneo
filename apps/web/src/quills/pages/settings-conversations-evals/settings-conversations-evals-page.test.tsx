import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { listAssistantEvalRunsFixture } from "../../api/team/list-assistant-eval-runs.fixture";
import { runAssistantEvalFixture } from "../../api/team/run-assistant-eval.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { SettingsConversationsEvalsPage } from "./settings-conversations-evals-page";

const passedRun = runAssistantEvalFixture.ok({
  id: "eval-run-1",
  channel: "all",
  promptDigest: "abcdef1234567890",
  totalCases: 2,
  passedCases: 2,
  groundingScore: 1,
  escalationScore: 1,
  declineScore: 1,
  passed: true,
  details: [
    {
      id: "case-1",
      category: "grounding",
      passed: true,
    },
    {
      id: "case-2",
      category: "decline",
      passed: true,
    },
  ],
});

const failedRun = runAssistantEvalFixture.ok({
  id: "eval-run-2",
  channel: "email",
  promptDigest: "fedcba0987654321",
  totalCases: 2,
  passedCases: 1,
  groundingScore: 0.5,
  escalationScore: 1,
  declineScore: 1,
  passed: false,
  details: [
    {
      id: "case-3",
      category: "escalation",
      passed: false,
      reason: "Missed handoff",
    },
  ],
});

let api: ReturnType<typeof mockApi>;

describe("SettingsConversationsEvalsPage", () => {
  describePageContract(meta, SettingsConversationsEvalsPage, {
    loading: { prepare: () => mockApi().defer(() => undefined) },
    failed: { prepare: () => mockApi().fail() },
    empty: {
      prepare: () =>
        mockApi().reply(listAssistantEvalRunsFixture.ok({ items: [] })),
      assert: async (view) => {
        expect(
          await view.findByText("No evaluation runs recorded"),
        ).toBeInTheDocument();
      },
    },
    ready: {
      prepare: () =>
        mockApi().reply(
          listAssistantEvalRunsFixture.ok({ items: [passedRun] }),
        ),
      assert: async (view) => {
        expect(
          await view.findByText("Evaluation passed — Auto mode unlocked"),
        ).toBeInTheDocument();
        expect(view.getByText("case-1")).toBeInTheDocument();
      },
    },
    done: {
      prepare: () => {
        api = mockApi();
        api.reply(listAssistantEvalRunsFixture.ok({ items: [] }));
        api.reply(passedRun);
        api.reply(listAssistantEvalRunsFixture.ok({ items: [passedRun] }));
      },
      act: async (view) => {
        fireEvent.click(
          await view.findByRole("button", { name: "Run guardrail eval" }),
        );
      },
      assert: async (view) => {
        await waitFor(() =>
          expect(api.calls("runQuillsAssistantEval")).toHaveLength(1),
        );
        expect(await api.calls("runQuillsAssistantEval")[0]!.json()).toEqual({
          channel: "all",
        });
        expect(await view.findByText("case-1")).toBeInTheDocument();
      },
    },
  });

  it("switches the inspected run when another history item is selected", async () => {
    mockApi().reply(
      listAssistantEvalRunsFixture.ok({ items: [passedRun, failedRun] }),
    );
    const view = renderPage(SettingsConversationsEvalsPage, meta);
    expect(await view.findByText("case-1")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: /1\/2 passed/ }));
    expect(await view.findByText("case-3")).toBeInTheDocument();
    expect(view.getByText("Missed handoff")).toBeInTheDocument();
  });

  it("disables running evals when the viewer lacks manageSettings permission", async () => {
    mockApi().reply(listAssistantEvalRunsFixture.ok({ items: [passedRun] }));
    const view = renderPage(SettingsConversationsEvalsPage, meta, {
      permissions: { manageSettings: false },
    });
    expect(
      await view.findByRole("button", { name: "Run guardrail eval" }),
    ).toBeDisabled();
  });
});
