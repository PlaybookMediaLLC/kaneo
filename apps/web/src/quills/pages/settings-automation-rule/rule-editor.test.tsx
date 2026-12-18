import { fireEvent, within } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { fill, press } from "../../test/actions";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { RuleEditor } from "./rule-editor";
import { ruleOptions } from "./rule-options";

const workflow = getWorkflowFixture.ok({
  name: "Original",
  triggerType: "message.created",
  graph: { nodes: [{ id: "t", type: "trigger" }], edges: [] },
});
function viewRule() {
  return renderPage(
    () => (
      <RuleEditor
        workflow={workflow}
        options={ruleOptions()}
        isCurrent={vi.fn()}
        refresh={vi.fn()}
      />
    ),
    meta,
  );
}
it("keeps the draft when inspecting runs and requires confirmation to discard it", async () => {
  const api = mockApi();
  api.reply({ runs: [] });
  const view = viewRule();
  fill("Rule name", "Pending");
  expect(view.getByRole("button", { name: "Publish" })).toBeDisabled();
  expect(
    view.getByRole("button", { name: "Test on a conversation" }),
  ).toBeDisabled();
  fireEvent.click(view.getByRole("tab", { name: "Runs" }));
  expect(await view.findByText("No recorded runs yet.")).toBeVisible();
  fireEvent.click(view.getByRole("tab", { name: "Builder" }));
  expect(await view.findByLabelText("Rule name")).toHaveValue("Pending");
  press("Discard changes");
  const dialog = await view.findByRole("alertdialog");
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Discard changes" }),
  );
  expect(view.getByLabelText("Rule name")).toHaveValue("Original");
});
