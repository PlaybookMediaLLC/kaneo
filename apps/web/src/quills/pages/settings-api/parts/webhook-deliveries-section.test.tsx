import { fireEvent, waitFor, within } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { createWebhookFixture } from "../../../api/team/create-webhook.fixture";
import { renderComponent, teamElement } from "../../../test/render";
import { WebhookDeliveriesSection } from "./webhook-deliveries-section";
it("scopes the list to the current workspace and respects disabled controls", async () => {
  const api = mockApi();
  api.reply({ webhooks: [] });
  const view = renderComponent(
    teamElement(
      <WebhookDeliveriesSection workspaceId="w1" disabled />,
      {},
      "w1",
    ),
  );
  expect(view.getByRole("button", { name: "Manage webhooks" })).toBeDisabled();
  expect(api.calls()).toHaveLength(0);
  view.rerender(
    teamElement(<WebhookDeliveriesSection workspaceId="w1" />, {}, "w1"),
  );
  fireEvent.click(view.getByRole("button", { name: "Manage webhooks" }));
  expect(
    await view.findByText("No webhooks configured for this workspace."),
  ).toBeVisible();
  expect(new URL(api.calls()[0].url).pathname).toBe("/api/quills/w1/webhooks");
});

it("hides the section from members and never loads endpoints", () => {
  const api = mockApi();
  const view = renderComponent(
    teamElement(
      <WebhookDeliveriesSection workspaceId="w1" />,
      { manageSettings: false },
      "w1",
    ),
  );
  expect(view.queryByRole("heading", { name: "Webhooks" })).toBeNull();
  expect(view.queryByText("Manage webhooks")).toBeNull();
  expect(api.calls()).toHaveLength(0);
});

it("creates and rotates without retaining the one-time secret after dismissal", async () => {
  const api = mockApi();
  const hook = createWebhookFixture.ok().webhook;
  const row = {
    ...hook,
    url: "https://example.org/receiver",
    events: ["post.created"],
  };
  const list = { availableEvents: ["post.created"], webhooks: [row] };
  api.reply({ ...list, webhooks: [] });
  api.reply({ items: [] });
  api.reply({ webhook: row, secret: "new-secret-once" });
  api.reply(list);
  api.reply({ webhook: row, secret: "rotated-secret-once" });
  api.reply(list);
  const view = renderComponent(
    teamElement(<WebhookDeliveriesSection workspaceId="w1" />, {}, "w1"),
  );
  expect(
    view.getByRole("heading", { level: 2, name: "Webhooks" }),
  ).toBeVisible();
  expect(
    view.getByText(
      "Add endpoints, choose which events to send, and review signed deliveries.",
    ),
  ).toBeVisible();
  fireEvent.click(view.getByRole("button", { name: "Manage webhooks" }));
  fireEvent.click(await view.findByRole("button", { name: "New webhook" }));
  fireEvent.change(await view.findByLabelText("Endpoint URL"), {
    target: { value: row.url },
  });
  fireEvent.click(view.getByText("post"));
  fireEvent.click(view.getByRole("checkbox", { name: "post.created" }));
  fireEvent.click(view.getByRole("button", { name: "Save webhook" }));
  expect(await view.findByText("new-secret-once")).toBeVisible();
  expect(await api.calls("createQuillsWebhook")[0]!.json()).toEqual({
    url: row.url,
    events: row.events,
    boardIds: [],
  });
  fireEvent.click(view.getByRole("button", { name: "Done" }));
  expect(view.queryByText("new-secret-once")).toBeNull();
  fireEvent.click(await view.findByRole("button", { name: "Rotate secret" }));
  fireEvent.click(
    within(await view.findByRole("alertdialog")).getByRole("button", {
      name: "Rotate secret",
    }),
  );
  expect(await view.findByText("rotated-secret-once")).toBeVisible();
  fireEvent.click(view.getByRole("button", { name: "Done" }));
  await waitFor(() =>
    expect(view.queryByText("rotated-secret-once")).toBeNull(),
  );
});
