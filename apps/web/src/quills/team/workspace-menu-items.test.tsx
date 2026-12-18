import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../test/render";
import { Menu, MenuPopup } from "../ui/upstream";
import { WorkspaceMenuItems } from "./workspace-menu-items";

const setActive = vi.hoisted(() =>
  vi.fn().mockResolvedValue({ data: null, error: null }),
);
vi.mock("@/lib/auth-client", () => ({
  authClient: { organization: { setActive } },
}));
vi.mock("@/hooks/queries/workspace/use-get-workspaces", () => ({
  default: () => ({ data: [{ id: "workspace 2", name: "Globex" }] }),
}));

describe("WorkspaceMenuItems", () => {
  it("links each workspace to its teammate app and syncs active organization on click", async () => {
    setActive.mockClear();
    const view = renderComponent(
      <RouterContextProvider
        router={createRouter({
          routeTree: createRootRoute(),
          history: createMemoryHistory(),
        })}
      >
        <Menu open>
          <MenuPopup>
            <WorkspaceMenuItems />
          </MenuPopup>
        </Menu>
      </RouterContextProvider>,
    );
    const item = await view.findByRole("menuitem", { name: "Globex" });
    expect(item).toHaveAttribute("href", "/feedback/workspace%202");
    fireEvent.click(item);
    expect(setActive).toHaveBeenCalledWith({ organizationId: "workspace 2" });
  });
});
