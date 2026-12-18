import { expect, it } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { message, now } from "../overview.fixture";
import { Activity } from "./activity";

it("prefers the viewer's notifications and does not link an inaccessible post", async () => {
  const api = mockApi();
  api.reply({
    notifications: [
      {
        id: "note",
        title: "New reply",
        body: "Addressed today",
        createdAt: message.waitingSince,
        postId: null,
        post: null,
      },
    ],
  });
  const page = renderComponent(
    teamElement(<Activity messages={[message]} now={now} />),
  );
  expect(await page.findByText("Addressed today")).toBeVisible();
  expect(page.queryByText(message.customer)).toBeNull();
  expect(page.queryByRole("link")).toBeNull();
});
it("shows the visible queue when the notification inbox is empty", async () => {
  const api = mockApi();
  api.reply({ notifications: [] });
  const page = renderComponent(
    teamElement(<Activity messages={[message]} now={now} />),
  );
  expect(await page.findByRole("link", { name: /Jess Lee/ })).toHaveAttribute(
    "href",
    "/feedback/workspace_test_1/conversations/conv_1",
  );
  expect(page.getByText(message.preview)).toBeVisible();
  expect(page.getByText("is waiting for a reply")).toBeVisible();
  expect(page.getByText(/Waiting since/)).toBeVisible();
});
