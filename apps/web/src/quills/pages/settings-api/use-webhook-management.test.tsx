import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { createWebhookFixture } from "../../api/team/create-webhook.fixture";
import { renderComponent, teamElement } from "../../test/render";
import { WebhookManagement } from "./parts/webhook-management";

const hook = {
  ...createWebhookFixture.ok().webhook,
  url: "https://example.org/receiver",
  events: ["post.created"],
};
const list = {
  availableEvents: ["post.created", "comment.created"],
  webhooks: [hook],
};

it("keeps the draft visible on failed submit and allows a retry", async () => {
  const api = mockApi();
  api.reply(list);
  api.reply({ items: [], nextOffset: null });
  api.fail();
  api.reply({ webhook: hook, secret: "once-only" });
  api.reply(list);
  const view = renderComponent(
    teamElement(<WebhookManagement workspaceId="w1" />, {}, "w1"),
  );
  fireEvent.click(await view.findByRole("button", { name: "New webhook" }));
  fireEvent.change(await view.findByLabelText("Endpoint URL"), {
    target: { value: hook.url },
  });
  fireEvent.click(view.getByText("post"));
  fireEvent.click(view.getByRole("checkbox", { name: "post.created" }));
  const save = view.getByRole("button", { name: "Save webhook" });
  fireEvent.click(save);
  expect(await view.findByRole("alert")).toHaveTextContent(
    "Something went wrong",
  );
  expect(view.getByLabelText("Endpoint URL")).toHaveValue(hook.url);
  expect(view.getByRole("checkbox", { name: "post.created" })).toBeChecked();
  fireEvent.click(view.getByRole("button", { name: "Try again" }));
  fireEvent.click(save);
  expect(await view.findByText("once-only")).toBeVisible();
  expect(api.calls("createQuillsWebhook")).toHaveLength(2);
});
