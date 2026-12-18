import { waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { getPortalProductFixture } from "../../api/portal/get-portal-product.fixture";
import { listPortalStatusesFixture } from "../../api/feedback/list-portal-statuses.fixture";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useBoardDirectory } from "./use-board-directory";
it("excludes other products from board navigation", async () => {
  const api = mockApi();
  api.reply(
    getPortalProductFixture.ok({
      slug: "shots",
      publicBoardId: "open",
      memberBoardId: "members",
    }),
  );
  api.reply({ items: [{ id: "other" }, { id: "open" }, { id: "members" }] });
  api.reply(listPortalStatusesFixture.ok());
  const { result } = renderQuillsHook(
    () =>
      useBoardDirectory({
        workspace: "acme",
        viewer: { kind: "anonymous" },
        boardId: "open",
        remember: () => undefined,
        product: "shots",
      }),
    {},
  );
  await waitFor(() =>
    expect(result.current.visible?.map((b) => b.id)).toEqual([
      "open",
      "members",
    ]),
  );
});
