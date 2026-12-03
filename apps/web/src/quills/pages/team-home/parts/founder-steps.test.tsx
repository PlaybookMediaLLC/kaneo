import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { describe, expect, it, vi } from "vite-plus/test";
import { press } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import { FounderSteps } from "./founder-steps";

describe("FounderSteps", () => {
  it("renders all five steps and invokes preset selection for workspace managers", () => {
    const onChoosePreset = vi.fn();
    const view = renderComponent(
      <RouterContextProvider
        router={createRouter({
          routeTree: createRootRoute(),
          history: createMemoryHistory(),
        })}
      >
        <FounderSteps
          workspaceId="workspace_test_1"
          boards={[{ id: "board_1", name: "Ideas" }]}
          completed={new Set(["portal"])}
          activePreset="solo_founder"
          canManage={true}
          applyingPreset={false}
          onChoosePreset={onChoosePreset}
          onToggleStep={vi.fn()}
          onMarkComplete={vi.fn()}
        />
      </RouterContextProvider>,
    );
    expect(view.getByText("Choose workspace mode")).toBeVisible();
    expect(view.getByText("Optional Orchestrator GitHub intake")).toBeVisible();
    expect(view.getByText("Verify & approve first release")).toBeVisible();
    press("Full workspace");
    expect(onChoosePreset).toHaveBeenCalledWith("full");
  });
});
