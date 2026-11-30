import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { WebhookDeliveriesPanel } from "./webhook-deliveries-panel";
it("loads deliveries only on request and replays the selected delivery", async () => {
  const api = mockApi();
  api.reply({
    deliveries: [
      {
        id: "d1",
        eventId: "e1",
        eventType: "post.created",
        status: "failed",
        attempt: 1,
        httpStatus: 500,
        durationMs: 42,
        responseSnippet: null,
        error: null,
        createdAt: "2026-01-01T00:00:00Z",
      },
    ],
  });
  const view = renderComponent(
    <WebhookDeliveriesPanel workspaceId="w1" webhookId="h1" />,
  );
  expect(api.calls()).toHaveLength(0);
  fireEvent.click(view.getByRole("button", { name: "View deliveries" }));
  expect(await view.findByText("post.created")).toBeVisible();
  api.reply({ queued: true });
  api.reply({ deliveries: [] });
  fireEvent.click(view.getByRole("button", { name: "Replay" }));
  await waitFor(() => expect(api.calls()).toHaveLength(3));
  expect(new URL(api.calls()[1].url).pathname).toBe(
    "/api/quills/w1/webhooks/h1/deliveries/d1/replay",
  );
  expect(api.calls()[1].method).toBe("POST");
  expect(
    await view.findByText("No delivery attempts recorded yet."),
  ).toBeVisible();
});
it("keeps retry controls available after a failed request", async () => {
  const api = mockApi();
  api.fail();
  const view = renderComponent(
    <WebhookDeliveriesPanel workspaceId="w1" webhookId="h1" />,
  );
  fireEvent.click(view.getByRole("button", { name: "View deliveries" }));
  expect(await view.findByRole("alert")).toBeVisible();
  expect(view.getByRole("button", { name: "View deliveries" })).toBeEnabled();
});
