import { fireEvent, within, waitFor } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { RuleVersions } from "./rule-versions";

function setup(canRestore: boolean) {
  const api = mockApi();
  api.reply({
    versions: [
      {
        id: "v1",
        name: "Triage",
        triggerType: "message.created",
        nodeCount: 3,
        edgeCount: 2,
        createdByName: "Sam",
        createdAt: "2026-12-01T10:30:00Z",
      },
    ],
  });
  const onRestored = vi.fn();
  const view = renderPage(
    () => (
      <RuleVersions
        workflowId="one"
        isCurrent={async () => true}
        canRestore={canRestore}
        onClose={vi.fn()}
        onRestored={onRestored}
        onDenied={vi.fn()}
      />
    ),
    meta,
  );
  return { api, onRestored, view };
}
it("allows inspection while live but no restore", async () => {
  const { view } = setup(false);
  expect(await view.findByText("Saved by Sam")).toBeVisible();
  expect(
    view.queryByRole("button", { name: /Options for the version/ }),
  ).toBeNull();
});
it("requires confirmation before posting a specific version", async () => {
  const { api, onRestored, view } = setup(true);
  api.reply({ id: "one" });
  fireEvent.click(
    await view.findByRole("button", { name: /Options for the version/ }),
  );
  fireEvent.click(await view.findByRole("menuitem", { name: "Restore" }));
  expect(api.calls("restoreQuillsWorkflowVersion")).toHaveLength(0);
  fireEvent.click(
    within(await view.findByRole("alertdialog")).getByRole("button", {
      name: "Restore",
    }),
  );
  await waitFor(() => expect(onRestored).toHaveBeenCalledOnce());
  expect(api.calls("restoreQuillsWorkflowVersion")[0].url).toContain(
    "/workflows/one/versions/v1/restore",
  );
});
