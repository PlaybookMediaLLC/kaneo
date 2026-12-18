import { fireEvent, waitFor } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { ruleOptions } from "../settings-automation-rule/rule-options";
import { meta } from "./meta";
import { RuleRows } from "./rule-rows";
import { useRuleOrder } from "./use-rule-order";

it("uses the full order for a move across a page boundary", async () => {
  const api = mockApi();
  api.reply({ runs: [] });
  api.reply({ workflowIds: ["b", "a"] });
  const rule = getWorkflowFixture.ok({
    id: "b",
    name: "Second",
    triggerType: "message.created",
  });
  const view = renderPage(() => {
    const order = useRuleOrder(["a", "b"], vi.fn());
    return (
      <RuleRows
        rules={[rule]}
        counts={[]}
        options={ruleOptions()}
        order={order}
        start={1}
        total={2}
        activeId="b"
        href={(id) => "/" + id}
        onActive={vi.fn()}
        setDragging={vi.fn()}
        onOpen={vi.fn()}
        onPeek={vi.fn()}
      />
    );
  }, meta);
  expect(view.getByRole("button", { name: "Reorder Second" })).toBeEnabled();
  fireEvent.click(view.getByRole("button", { name: "Options for Second" }));
  fireEvent.click(await view.findByRole("menuitem", { name: "Move up" }));
  await waitFor(() =>
    expect(api.calls("reorderQuillsWorkflows")).toHaveLength(1),
  );
  expect(await api.calls("reorderQuillsWorkflows")[0].json()).toEqual({
    workflowIds: ["b", "a"],
  });
});
