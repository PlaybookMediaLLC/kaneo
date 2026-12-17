import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createGuidanceRuleFixture } from "../../api/team/create-guidance-rule.fixture";
import { getGuidanceRuleStatsFixture } from "../../api/team/get-guidance-rule-stats.fixture";
import { listGuidanceRulesFixture } from "../../api/team/list-guidance-rules.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { GuidanceSection } from "./guidance-section";

function renderSection() {
  return renderComponent(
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
      <GuidanceSection workspaceId="workspace_test_1" />
    </TeamRuntimeProvider>,
  );
}

describe("GuidanceSection", () => {
  it("renders the empty state and creates a new guidance rule", async () => {
    const api = mockApi();
    const created = createGuidanceRuleFixture.ok({
      id: "rule_1",
      name: "Refund policy",
      agent: "agent",
      appliesWhen: "refund asked",
      instruction: "Cite the refund policy.",
      enabled: true,
      priority: 0,
    });
    api.reply(listGuidanceRulesFixture.ok({ items: [] }));
    api.reply(getGuidanceRuleStatsFixture.ok({ items: [] }));
    api.reply(created);
    api.reply(listGuidanceRulesFixture.ok({ items: [created] }));
    api.reply(getGuidanceRuleStatsFixture.ok({ items: [] }));

    const view = renderSection();
    expect(await view.findByText("No guidance rules")).toBeVisible();

    fireEvent.click(view.getByRole("button", { name: "New rule" }));
    const dialog = await view.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Rule name"), {
      target: { value: "Refund policy" },
    });
    fireEvent.change(within(dialog).getByLabelText("Applies when (optional)"), {
      target: { value: "refund asked" },
    });
    fireEvent.change(within(dialog).getByLabelText("Instruction"), {
      target: { value: "Cite the refund policy." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.calls("createQuillsGuidanceRule")).toHaveLength(1),
    );
    expect(await view.findByText("Refund policy")).toBeVisible();
  });
});

it("moves the selected rule through the drag target using the full ordered list", async () => {
  const api = mockApi();
  const items = ["Refunds", "Pricing"].map((name, priority) =>
    createGuidanceRuleFixture.ok({
      id: "rule_" + priority,
      name,
      priority,
      agent: "agent",
      enabled: true,
    }),
  );
  api.reply({ items });
  api.reply({ items: [] });
  const reordered = { items: [...items].reverse() };
  api.reply(reordered);
  api.reply(reordered);
  api.reply({ items: [] });
  const view = renderSection();
  const drag = (label: string) =>
    view.getByText(label).closest("[draggable=true]")!;
  await view.findByText("Refunds");
  const store = new Map<string, string>();
  const dataTransfer = {
    setData: (key: string, value: string) => store.set(key, value),
    getData: (key: string) => store.get(key) ?? "",
  };
  fireEvent.dragStart(drag("Refunds"), { dataTransfer });
  fireEvent.drop(drag("Pricing"), { dataTransfer });
  await waitFor(() =>
    expect(api.calls("reorderQuillsGuidanceRules")).toHaveLength(1),
  );
  expect(await api.calls("reorderQuillsGuidanceRules")[0]!.json()).toEqual({
    ruleIds: ["rule_1", "rule_0"],
  });
});
