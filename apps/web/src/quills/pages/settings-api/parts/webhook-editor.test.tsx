import { fireEvent, waitFor } from "@testing-library/react";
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

it("refetches changed URL and events while retaining off-page board filters", async () => {
  const api = mockApi();
  const stored = { ...hook, boardIds: ["b0"] };
  const changed = {
    ...stored,
    url: "https://example.org/changed",
    events: ["comment.created"],
  };
  api.reply({ ...list, webhooks: [stored] });
  api.reply({ webhook: stored });
  api.reply({ items: [], nextOffset: null });
  api.reply({ webhook: changed });
  api.reply({ ...list, webhooks: [changed] });
  api.reply({ webhook: changed });
  const view = renderComponent(
    teamElement(<WebhookManagement workspaceId="w1" />, {}, "w1"),
  );
  fireEvent.click(await view.findByRole("button", { name: "Edit webhook" }));
  const url = await view.findByLabelText("Endpoint URL");
  expect(url).toHaveValue(stored.url);
  fireEvent.change(url, { target: { value: changed.url } });
  fireEvent.click(view.getByText("post"));
  fireEvent.click(view.getByRole("checkbox", { name: "post.created" }));
  fireEvent.click(view.getByText("comment"));
  fireEvent.click(view.getByRole("checkbox", { name: "comment.created" }));
  fireEvent.click(view.getByRole("button", { name: "Save webhook" }));
  await waitFor(() => expect(view.queryByLabelText("Endpoint URL")).toBeNull());
  expect(view.getByText(changed.url)).toBeVisible();
  expect(await api.calls("updateQuillsWebhook")[0]!.json()).toEqual({
    url: changed.url,
    events: changed.events,
    boardIds: ["b0"],
  });
});
