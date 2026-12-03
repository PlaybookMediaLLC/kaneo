import { waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { setBoardDeliveryFixture } from "../../../api/team/set-board-delivery.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { press } from "../../../test/actions";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { DeliveryQuickLink } from "./delivery-quick-link";

vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({
    data: [{ id: "proj_1", name: "Core App", archivedAt: null }],
  }),
}));

describe("DeliveryQuickLink", () => {
  it("links a board delivery project via PUT /boards/{boardId}/delivery", async () => {
    const api = mockApi();
    api.reply(setBoardDeliveryFixture.ok());
    const onLinked = vi.fn();
    renderComponent(
      <TeamRuntimeProvider
        value={{
          workspaceId: "workspace_test_1",
          viewer: { kind: "user", id: "user_1" },
          permissions: {
            read: true,
            create: true,
            update: true,
            delete: true,
            manageSettings: true,
          },
        }}
      >
        <DeliveryQuickLink
          workspaceId="workspace_test_1"
          boards={[{ id: "board_1", name: "Ideas" }]}
          onLinked={onLinked}
        />
      </TeamRuntimeProvider>,
    );
    press("Save delivery link");
    await waitFor(() => expect(onLinked).toHaveBeenCalledOnce());
    const calls = api.calls("setQuillsBoardDelivery");
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toContain("/boards/board_1/delivery");
  });
});
