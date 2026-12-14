import { act, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vite-plus/test";
import { createGuidanceRuleFixture } from "../../api/team/create-guidance-rule.fixture";
import { deleteGuidanceRuleFixture } from "../../api/team/delete-guidance-rule.fixture";
import { getGuidanceRuleStatsFixture } from "../../api/team/get-guidance-rule-stats.fixture";
import { listGuidanceRulesFixture } from "../../api/team/list-guidance-rules.fixture";
import { reorderGuidanceRulesFixture } from "../../api/team/reorder-guidance-rules.fixture";
import { updateGuidanceRuleFixture } from "../../api/team/update-guidance-rule.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useGuidanceSectionState } from "./use-guidance-section-state";

const wrapper = ({ children }: { children: ReactNode }) => (
  <TeamRuntimeProvider
    value={{
      workspaceId: "workspace_test_1",
      viewer: { kind: "user", id: "user_test_1" },
      permissions: {
        read: true,
        create: true,
        update: true,
        delete: true,
        manageSettings: true,
        viewRevenue: true,
      },
    }}
  >
    {children}
  </TeamRuntimeProvider>
);

const rule1 = createGuidanceRuleFixture.ok({
  id: "rule_1",
  name: "Billing tone",
  agent: "agent",
  instruction: "Stay empathetic.",
  enabled: true,
  priority: 0,
});
const rule2 = createGuidanceRuleFixture.ok({
  id: "rule_2",
  name: "Copilot summary",
  agent: "copilot",
  instruction: "Use bullets.",
  enabled: true,
  priority: 1,
});

describe("useGuidanceSectionState", () => {
  it("loads rules with stats and supports create, toggle, reorder, and delete", async () => {
    const api = mockApi();
    const listOk = listGuidanceRulesFixture.ok({ items: [rule1, rule2] });
    const statsOk = getGuidanceRuleStatsFixture.ok({
      items: [{ ruleId: "rule_1", appliedCount: 12, lastAppliedAt: null }],
    });
    api.reply(listOk);
    api.reply(statsOk);
    // create + invalidations
    api.reply(createGuidanceRuleFixture.ok({ id: "rule_3" }));
    api.reply(listOk);
    api.reply(statsOk);
    // toggle + invalidations
    api.reply(updateGuidanceRuleFixture.ok({ id: "rule_1", enabled: false }));
    api.reply(listOk);
    api.reply(statsOk);
    // reorder + invalidations
    api.reply(reorderGuidanceRulesFixture.ok({ items: [rule2, rule1] }));
    api.reply(listOk);
    api.reply(statsOk);
    // delete + invalidations
    api.reply(deleteGuidanceRuleFixture.ok({ id: "rule_2" }));
    api.reply(listGuidanceRulesFixture.ok({ items: [rule1] }));
    api.reply(statsOk);

    const view = renderQuillsHook(
      () => useGuidanceSectionState("workspace_test_1"),
      { wrapper },
    );

    await waitFor(() => expect(view.result.current.items).toHaveLength(2));
    expect(view.result.current.statsById.get("rule_1")).toBe(12);

    act(() => view.result.current.openEditor(null));
    await act(async () => {
      const problem = await view.result.current.handleSave({
        name: "Escalate VIP",
        agent: "agent",
        appliesWhen: "VIP account",
        instruction: "Hand off immediately.",
        enabled: true,
      });
      expect(problem).toBeUndefined();
    });
    expect(api.calls("createQuillsGuidanceRule")).toHaveLength(1);

    await act(async () => {
      await view.result.current.toggleRule(rule1, false);
    });
    expect(api.calls("updateQuillsGuidanceRule")).toHaveLength(1);

    await act(async () => {
      await view.result.current.moveRule("rule_2", "up");
    });
    expect(api.calls("reorderQuillsGuidanceRules")).toHaveLength(1);
    expect(await api.calls("reorderQuillsGuidanceRules")[0]!.json()).toEqual({
      ruleIds: ["rule_2", "rule_1"],
    });

    act(() => view.result.current.setToDelete(rule2));
    await act(async () => {
      await view.result.current.handleDelete();
    });
    expect(api.calls("deleteQuillsGuidanceRule")).toHaveLength(1);
  });
});
