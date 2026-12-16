import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { RuleRuns } from "./rule-runs";

it("fetches events on expansion, shows failures and links within the route workspace", async () => {
  const api = mockApi();
  const at = "2026-12-01T09:00:00Z";
  api.reply({
    runs: [
      { id: "r1", state: "done", startedAt: at, conversationId: "conv1" },
      { id: "r2", state: "interrupted", startedAt: at, conversationId: null },
    ],
  });
  api.reply({
    events: [
      "started",
      "action:add_tag",
      "unchanged:assign_team",
      "completed",
    ].map((kind) => ({ kind, at })),
  });
  api.reply({ events: [{ kind: "denied", at }] });
  const view = renderPage(() => <RuleRuns workflowId="w1" />, meta);
  const link = await view.findByRole("link", { name: "Open conversation" });
  expect(link.getAttribute("href")).toContain(
    "/feedback/workspace_test_1/conversations/conv1",
  );
  expect(api.calls("listQuillsWorkflowRunEvents")).toHaveLength(0);
  fireEvent.click(view.getByRole("button", { name: /Done/ }));
  const events = await view.findByRole("list", { name: "Event timeline" });
  expect(events).toHaveTextContent(
    /Started.*Add tag.*Assign team · already set.*Completed/,
  );
  fireEvent.click(view.getByRole("button", { name: /Interrupted/ }));
  expect(await view.findByText("Permission denied")).toHaveClass(
    "text-destructive",
  );
  expect(view.queryByText("Add tag")).toBeNull();
  api.reply({ runs: [] });
  fireEvent.click(view.getByRole("button", { name: "Refresh runs" }));
  expect(await view.findByText("No recorded runs yet.")).toBeVisible();
  expect(api.calls("listQuillsWorkflowRunEvents")[1].url).toContain(
    "/runs/r2/events",
  );
});
