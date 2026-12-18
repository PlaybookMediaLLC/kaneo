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

it("pauses and resumes using the server's latest status", async () => {
  const api = mockApi();
  const paused = { ...hook, status: "disabled" };
  api.reply(list);
  api.reply({ webhook: paused });
  api.reply({ ...list, webhooks: [paused] });
  api.reply({ webhook: hook });
  api.reply(list);
  const view = renderComponent(
    teamElement(<WebhookManagement workspaceId="w1" />, {}, "w1"),
  );
  fireEvent.click(await view.findByRole("button", { name: "Pause" }));
  expect(await view.findByText("Paused")).toBeVisible();
  await waitFor(() =>
    expect(view.getByRole("button", { name: "Resume" })).toBeEnabled(),
  );
  fireEvent.click(view.getByRole("button", { name: "Resume" }));
  expect(await view.findByText("Active")).toBeVisible();
  expect(
    await Promise.all(
      api.calls("updateQuillsWebhook").map((request) => request.json()),
    ),
  ).toEqual([{ status: "disabled" }, { status: "active" }]);
});
