import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../test/render";
import {
  type ProductExperience,
  readProductMemory,
  recordProductPath,
} from "./product-memory";
import { useProductRouteMemory } from "./use-product-route-memory";

function Harness({
  experience,
  canSwitch = true,
  record = true,
  withDialog = false,
}: {
  experience: ProductExperience;
  canSwitch?: boolean;
  record?: boolean;
  withDialog?: boolean;
}) {
  useProductRouteMemory({
    userId: "user_1",
    workspaceId: "workspace_1",
    experience,
    canSwitch,
    record,
  });
  return (
    <>
      <input aria-label="Editor" />
      {withDialog ? <div role="dialog" /> : null}
    </>
  );
}

function renderHarness(
  initialPath: string,
  experience: ProductExperience,
  options: { canSwitch?: boolean; record?: boolean; withDialog?: boolean } = {},
) {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });
  const view = renderComponent(
    <RouterContextProvider router={router}>
      <Harness experience={experience} {...options} />
    </RouterContextProvider>,
  );
  return { view, router };
}

describe("useProductRouteMemory", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("persists the active route including normalized hash fragments on mount", async () => {
    renderHarness("/feedback/workspace_1/share#widget", "feedback");
    await waitFor(() => {
      expect(readProductMemory("user_1", "workspace_1")).toEqual({
        active: "feedback",
        projectsPath: undefined,
        feedbackPath: "/feedback/workspace_1/share#widget",
      });
    });
  });

  it("skips persisting routes when record is false", () => {
    renderHarness("/feedback/workspace_1/posts", "feedback", { record: false });
    expect(readProductMemory("user_1", "workspace_1")).toBeNull();
  });

  it("switches to Feedback on Alt+2 using saved Feedback memory and ignores inputs or open dialogs", async () => {
    recordProductPath(
      "user_1",
      "workspace_1",
      "feedback",
      "/feedback/workspace_1/conversations/queue",
    );
    const blocked = renderHarness(
      "/dashboard/workspace/workspace_1/inbox",
      "projects",
      { withDialog: true },
    );
    fireEvent.keyDown(window, { key: "2", code: "Digit2", altKey: true });
    expect(blocked.router.state.location.pathname).toBe(
      "/dashboard/workspace/workspace_1/inbox",
    );
    blocked.view.unmount();

    const { view, router } = renderHarness(
      "/dashboard/workspace/workspace_1/inbox",
      "projects",
    );

    const input = view.getByLabelText("Editor");
    fireEvent.keyDown(input, { key: "2", code: "Digit2", altKey: true });
    expect(router.state.location.pathname).toBe(
      "/dashboard/workspace/workspace_1/inbox",
    );

    fireEvent.keyDown(window, { key: "2", code: "Digit2", altKey: true });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(
        "/feedback/workspace_1/conversations/queue",
      );
    });
  });

  it("does not switch when canSwitch is false", () => {
    const { router } = renderHarness(
      "/dashboard/workspace/workspace_1",
      "projects",
      { canSwitch: false },
    );
    fireEvent.keyDown(window, { key: "2", code: "Digit2", altKey: true });
    expect(router.state.location.pathname).toBe(
      "/dashboard/workspace/workspace_1",
    );
  });
});
