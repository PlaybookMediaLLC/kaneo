import { describe, expect, it, vi } from "vite-plus/test";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { press } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import { DeliveryStepAction } from "./delivery-step-action";

vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({
    data: [{ id: "proj_1", name: "Core App", archivedAt: null }],
  }),
}));

describe("DeliveryStepAction", () => {
  it("expands the board delivery quick-link form on click", () => {
    const view = renderComponent(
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
        <DeliveryStepAction
          workspaceId="workspace_test_1"
          boards={[{ id: "board_1", name: "Ideas" }]}
          onLinked={vi.fn()}
        />
      </TeamRuntimeProvider>,
    );
    expect(
      view.queryByRole("button", { name: "Save delivery link" }),
    ).toBeNull();
    press("Link board delivery");
    expect(
      view.getByRole("button", { name: "Save delivery link" }),
    ).toBeVisible();
  });
});
