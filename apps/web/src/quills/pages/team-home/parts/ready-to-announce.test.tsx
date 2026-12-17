import { expect, it, vi } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { fetchAdminOverviewFixture } from "../../../api/team/fetch-admin-overview.fixture";
import { ReadyToAnnounce } from "./ready-to-announce";
it("offers no draft action when nothing has shipped", () => {
  const view = renderComponent(
    teamElement(
      <ReadyToAnnounce
        feedback={fetchAdminOverviewFixture.ok().feedback}
        open={vi.fn()}
      />,
    ),
  );
  expect(view.getByText(/All shipped requests/)).toBeVisible();
  expect(view.queryByRole("button")).toBeNull();
});
