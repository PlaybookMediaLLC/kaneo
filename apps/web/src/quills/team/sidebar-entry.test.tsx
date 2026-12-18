import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../test/render";
import { SidebarProvider } from "../ui/upstream";
import { QuillsSidebarEntry } from "./sidebar-entry";

const state = vi.hoisted(() => ({ canRead: true }));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "workspace_1" } }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canReadQuills: () => state.canRead }),
}));

function renderEntry(path: string) {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  return renderComponent(
    <RouterContextProvider router={router}>
      <SidebarProvider>
        <QuillsSidebarEntry />
      </SidebarProvider>
    </RouterContextProvider>,
  );
}

describe("QuillsSidebarEntry", () => {
  beforeEach(() => {
    state.canRead = true;
    window.localStorage.clear();
  });

  it("renders the symmetric Projects | Feedback switcher in the workspace sidebar", async () => {
    const view = renderEntry("/dashboard/workspace/workspace_1/inbox");
    const projects = await view.findByRole("link", { name: "Projects" });
    const feedback = await view.findByRole("link", { name: "Feedback" });
    expect(projects).toHaveAttribute("aria-current", "page");
    expect(projects).toHaveAttribute(
      "href",
      "/dashboard/workspace/workspace_1",
    );
    expect(feedback).toHaveAttribute("href", "/feedback/workspace_1");
    expect(feedback).not.toHaveAttribute("aria-current");
  });

  it("hides the switcher from a member without Albus read access", () => {
    state.canRead = false;
    const view = renderEntry("/dashboard/workspace/workspace_1");
    expect(view.queryByRole("link")).not.toBeInTheDocument();
  });
});
