import { expect, it } from "vite-plus/test";
import { renderHome } from "./overview.fixture";
it("keeps founder controls out of the support checklist for readers", async () => {
  const view = renderHome({ permissions: { manageSettings: false } });
  expect(await view.findByText("Set up your support desk")).toBeVisible();
  expect(view.queryByText("Founder launch checklist")).toBeNull();
});
