import { fireEvent } from "@testing-library/react";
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

it("preserves board selections across pages and can remove all filters", async () => {
  const api = mockApi();
  const first = {
    items: [{ id: "one", name: "First board" }],
    nextOffset: 100,
  };
  api.reply(list);
  api.reply(first);
  api.reply({ items: [{ id: "last", name: "Last board" }], nextOffset: null });
  api.reply(first);
  const view = renderComponent(
    teamElement(<WebhookManagement workspaceId="w1" />, {}, "w1"),
  );
  fireEvent.click(await view.findByRole("button", { name: "New webhook" }));
  fireEvent.click(await view.findByRole("checkbox", { name: "First board" }));
  fireEvent.click(view.getByRole("button", { name: "Next boards" }));
  fireEvent.click(await view.findByRole("checkbox", { name: "Last board" }));
  expect(
    new URL(api.calls("listQuillsBoards")[1]!.url).searchParams.get("offset"),
  ).toBe("100");
  expect(view.getByText("2 boards selected")).toBeVisible();
  fireEvent.click(view.getByRole("button", { name: "Previous boards" }));
  expect(
    await view.findByRole("checkbox", { name: "First board" }),
  ).toBeChecked();
  fireEvent.click(view.getByRole("button", { name: "Clear board filters" }));
  expect(view.getByRole("checkbox", { name: "First board" })).not.toBeChecked();
  expect(view.getByText("0 boards selected")).toBeVisible();
});
