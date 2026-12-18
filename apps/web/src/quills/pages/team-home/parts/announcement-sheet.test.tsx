import { expect, it, vi } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { sample } from "../overview.fixture";
import { AnnouncementSheet } from "./announcement-sheet";
it("readers can inspect shipped changes but cannot save", async () => {
  const api = mockApi();
  api.reply(sample);
  const view = renderComponent(
    teamElement(<AnnouncementSheet close={vi.fn()} />, { create: false }),
  );
  expect(await view.findByText("Folders")).toBeVisible();
  expect(view.queryByRole("checkbox")).toBeNull();
  expect(view.queryByRole("button", { name: /Save draft/ })).toBeNull();
  expect(api.calls().every((request) => request.method === "GET")).toBe(true);
});
