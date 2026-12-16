import { expect, it, vi } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { RuleEditor } from "./rule-editor";
import { ruleOptions } from "./rule-options";

const workflow = getWorkflowFixture.ok({
  name: "Original",
  triggerType: "message.created",
  graph: { nodes: [{ id: "t", type: "trigger" }], edges: [] },
});
function viewRule(update: boolean, live = false) {
  return renderPage(
    () => (
      <RuleEditor
        workflow={live ? { ...workflow, status: "live" } : workflow}
        options={ruleOptions()}
        isCurrent={vi.fn()}
        refresh={vi.fn()}
      />
    ),
    meta,
    { permissions: { update } },
  );
}
it("keeps inspection available to a manager without conversation update access", () => {
  const view = viewRule(false);
  expect(view.queryByRole("button", { name: "Publish" })).toBeNull();
  expect(view.queryByRole("button", { name: "Save draft" })).toBeNull();
  expect(view.getByRole("button", { name: "Versions" })).toBeEnabled();
});

it("offers a pause instead of publish or save on live rules", () => {
  const view = viewRule(true, true);
  expect(view.getByRole("button", { name: "Pause" })).toBeEnabled();
  expect(view.queryByRole("button", { name: "Save draft" })).toBeNull();
  expect(view.queryByRole("button", { name: "Publish" })).toBeNull();
});
