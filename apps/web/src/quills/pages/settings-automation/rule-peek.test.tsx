import { it, expect, vi } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { renderComponent } from "../../test/render";
import { ruleOptions } from "../settings-automation-rule/rule-options";
import { RulePeek } from "./rule-peek";

it("shows steps and a link to the original without any edit controls", async () => {
  const rule = getWorkflowFixture.ok({
    name: "Resolve",
    triggerType: "message.note_created",
    graph: {
      nodes: [
        { id: "start", type: "trigger" },
        { id: "a", type: "action", action: { type: "close" } },
      ],
      edges: [{ from: "start", to: "a" }],
    },
  });
  const view = renderComponent(
    <RulePeek
      rule={rule}
      options={ruleOptions()}
      href="/open-rule"
      onClose={vi.fn()}
    />,
  );
  expect(await view.findByText("Close conversation")).toBeVisible();
  expect(view.getByRole("link", { name: "Open rule" })).toHaveAttribute(
    "href",
    "/open-rule",
  );
  expect(view.queryByRole("combobox")).toBeNull();
});
