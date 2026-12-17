import { fireEvent, waitFor, within } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { createWebhookFixture } from "../../../api/team/create-webhook.fixture";
import { renderComponent, teamElement } from "../../../test/render";
import { WebhookManagement } from "./webhook-management";

const hook = {
  ...createWebhookFixture.ok().webhook,
  url: "https://example.org/receiver",
  events: ["post.created"],
};
const list = {
  availableEvents: ["post.created", "comment.created"],
  webhooks: [hook],
};

it("allows cancellation and deletes only after confirmation", async () => {
  const api = mockApi();
  api.reply(list);
  api.reply({ success: true });
  api.reply({ ...list, webhooks: [] });
  const view = renderComponent(
    teamElement(<WebhookManagement workspaceId="w1" />, {}, "w1"),
  );
  const remove = { name: "Delete webhook" };
  fireEvent.click(await view.findByRole("button", remove));
  const modal = within(await view.findByRole("alertdialog"));
  fireEvent.click(modal.getByRole("button", { name: /cancel/i }));
  await waitFor(() => expect(view.queryByRole("alertdialog")).toBeNull());
  expect(api.calls("deleteQuillsWebhook")).toHaveLength(0);
  fireEvent.click(view.getByRole("button", remove));
  fireEvent.click(
    within(await view.findByRole("alertdialog")).getByRole("button", remove),
  );
  expect(
    await view.findByText("No webhooks configured for this workspace."),
  ).toBeVisible();
  expect(api.calls("deleteQuillsWebhook")).toHaveLength(1);
  expect(new URL(api.calls("deleteQuillsWebhook")[0]!.url).pathname).toBe(
    "/api/quills/w1/webhooks/" + hook.id,
  );
});

it("documents the delivery wire headers separately from the verification sample", async () => {
  const api = mockApi();
  api.reply(list);
  const view = renderComponent(
    teamElement(<WebhookManagement workspaceId="w1" />, {}, "w1"),
  );
  fireEvent.click(await view.findByText("How to verify a delivery"));
  const instructions = view.getByText(/Pass the x-kaneo-timestamp/);
  expect(instructions).toBeVisible();
  expect(instructions).toHaveTextContent("x-kaneo-signature");
  expect(instructions).toHaveTextContent("x-kaneo-delivery");
  expect(view.getByText(/function verify/)).toHaveTextContent(
    "verify(ts, signature, rawBody, secret)",
  );
});
