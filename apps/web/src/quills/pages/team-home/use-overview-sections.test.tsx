import { expect, it } from "vite-plus/test";
import { getSetupStateFixture } from "../../api/team/get-setup-state.fixture";
import { renderHome } from "./overview.fixture";
it("hides customer content in both the queue and fallback feed when support is disabled", async () => {
  const view = renderHome(
    {},
    { ...getSetupStateFixture.ok().modules, supportInbox: false },
  );
  expect(await view.findByText("New feedback")).toBeVisible();
  expect(await view.findByText(/You’ll see comments/)).toBeVisible();
  expect(view.queryByText("Waiting customers")).toBeNull();
  expect(view.queryByText("Jess Lee")).toBeNull();
});
