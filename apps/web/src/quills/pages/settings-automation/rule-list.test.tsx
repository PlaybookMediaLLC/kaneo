import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { ShortcutListener } from "../../ui/upstream";
import { ruleOptions } from "../settings-automation-rule/rule-options";
import { meta } from "./meta";
import { RuleList } from "./rule-list";

function setup(size: number) {
  const api = mockApi();
  const rules = Array.from({ length: size }, (_, i) =>
    getWorkflowFixture.ok({
      id: String(i),
      name: "Rule " + i,
      triggerType: "message.created",
    }),
  );
  for (const _rule of rules) api.reply({ runs: [] });
  const view = renderPage(
    () => (
      <>
        <ShortcutListener />
        <RuleList
          rules={rules}
          counts={[]}
          options={ruleOptions()}
          refresh={vi.fn()}
        />
      </>
    ),
    meta,
  );
  return { api, view };
}
it("bounds last-run reads to the visible rows", async () => {
  const { api, view } = setup(11);
  await waitFor(() =>
    expect(api.calls("listQuillsWorkflowRuns")).toHaveLength(10),
  );
  expect(view.queryByText("Rule 10")).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Next" }));
  expect(await view.findByText("Rule 10")).toBeVisible();
  expect(api.calls("listQuillsWorkflowRuns")).toHaveLength(11);
});
it("supports keyboard navigation, range selection and one batched move", async () => {
  const { api, view } = setup(3);
  api.reply({ workflowIds: ["2", "0", "1"] });
  const key = (name: string, shiftKey = false) =>
    fireEvent.keyDown(document.body, { key: name, shiftKey });
  key("x");
  key("j");
  key("X", true);
  expect(view.getByText("2 selected")).toBeVisible();
  fireEvent.click(view.getByRole("button", { name: "Move down" }));
  await waitFor(() =>
    expect(api.calls("reorderQuillsWorkflows")).toHaveLength(1),
  );
  expect(await api.calls("reorderQuillsWorkflows")[0].json()).toEqual({
    workflowIds: ["2", "0", "1"],
  });
});
it("peeks from Space without opening a new route", async () => {
  const { view } = setup(2);
  fireEvent.keyDown(document.body, { key: "j" });
  fireEvent.keyDown(document.body, { key: " " });
  expect(await view.findByRole("dialog")).toHaveTextContent("Rule 1");
});

it("targets the focused rule with keyboard reorder", async () => {
  const { view, api } = setup(3);
  api.reply({ workflowIds: ["0", "2", "1"] });
  const handle = view.getByRole("button", { name: "Reorder Rule 2" });
  fireEvent.focus(handle);
  fireEvent.keyDown(handle, { key: "ArrowUp", altKey: true });
  await waitFor(() =>
    expect(api.calls("reorderQuillsWorkflows")).toHaveLength(1),
  );
  expect(await api.calls("reorderQuillsWorkflows")[0].json()).toEqual({
    workflowIds: ["0", "2", "1"],
  });
});
