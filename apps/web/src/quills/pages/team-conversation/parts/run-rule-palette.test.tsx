import { fireEvent, waitFor } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { listRunnableWorkflowsFixture } from "../../../api/team/list-runnable-workflows.fixture";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { RunRulePalette } from "./run-rule-palette";

const rules = listRunnableWorkflowsFixture.ok({
  workflows: [
    { id: "r1", name: "Billing", triggerType: "message.created" },
    { id: "r2", name: "Close", triggerType: "conversation.assigned" },
  ],
});

function setup() {
  const onClose = vi.fn();
  const view = renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "workspace_test_1",
        viewer: { kind: "user", id: "member" },
        permissions: {
          read: true,
          create: true,
          manageSettings: false,
          update: true,
          delete: false,
        },
      }}
    >
      <RunRulePalette conversationId="conv" onClose={onClose} />
    </TeamRuntimeProvider>,
  );
  return { view, onClose };
}
it("queues the filtered live rule as a member and waits for the request", async () => {
  const api = mockApi();
  api.reply(rules);
  let finish: ((response: unknown) => void) | undefined;
  api.defer(({ resolve }) => {
    finish = resolve;
  });
  const { view, onClose } = setup();
  await view.findByRole("option", { name: "Close" });
  fireEvent.change(view.getByRole("combobox"), { target: { value: "bill" } });
  expect(view.queryByRole("option", { name: "Close" })).toBeNull();
  fireEvent.click(view.getByRole("option", { name: "Billing" }));
  await waitFor(() =>
    expect(api.calls("runQuillsWorkflowManually")).toHaveLength(1),
  );
  const [call] = api.calls("runQuillsWorkflowManually");
  expect(call.url).toContain("/workspace_test_1/automation/workflows/r1/run");
  expect(await call.json()).toEqual({ conversationId: "conv" });
  fireEvent.keyDown(view.getByRole("combobox"), { key: "Escape" });
  expect(onClose).not.toHaveBeenCalled();
  finish?.({ workflowId: "r1", conversationId: "conv" });
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});
it("removes stale choices on an authoritative permission denial", async () => {
  const api = mockApi();
  api.reply(rules);
  api.reply({}, 403);
  const { view, onClose } = setup();
  fireEvent.click(await view.findByRole("option", { name: "Billing" }));
  expect(await view.findByRole("alert")).toBeVisible();
  expect(view.queryByRole("option")).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
});
it("explains an empty list without posting", async () => {
  const api = mockApi();
  api.reply({ workflows: [] });
  const { view } = setup();
  expect(await view.findByText("No live rules available.")).toBeVisible();
  expect(api.calls("runQuillsWorkflowManually")).toHaveLength(0);
});
