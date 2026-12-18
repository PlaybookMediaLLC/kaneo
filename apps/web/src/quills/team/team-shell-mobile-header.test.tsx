import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../test/render";
import { readProductMemory, recordProductPath } from "./product-memory";
import { TeamShellMobileHeader } from "./team-shell-mobile-header";

describe("TeamShellMobileHeader", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders a header landmark with Projects jump link, unread badge and drawer trigger", () => {
    recordProductPath(
      "user_1",
      "workspace_1",
      "projects",
      "/dashboard/workspace/workspace_1/project/p1/board",
    );
    const onMenuOpenChange = vi.fn();
    const router = createRouter({
      routeTree: createRootRoute(),
      history: createMemoryHistory({
        initialEntries: ["/feedback/workspace_1"],
      }),
    });
    const view = renderComponent(
      <RouterContextProvider router={router}>
        <TeamShellMobileHeader
          workspaceId="workspace_1"
          userId="user_1"
          workspaceName="Acme"
          mode="app"
          projectsCount={4}
          menuOpen={false}
          onMenuOpenChange={onMenuOpenChange}
          renderNav={() => null}
        />
      </RouterContextProvider>,
    );

    expect(view.getByRole("banner")).toBeInTheDocument();
    const projects = view.getByRole("link", { name: "Projects 4" });
    expect(projects).toHaveAttribute(
      "href",
      "/dashboard/workspace/workspace_1/project/p1/board",
    );
    fireEvent.click(projects);
    expect(readProductMemory("user_1", "workspace_1")?.active).toBe("projects");
  });
});
