import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { fireEvent, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../test/render";
import {
  type ProductExperience,
  readProductMemory,
  recordProductPath,
} from "./product-memory";
import { ProductSwitcher } from "./product-switcher";

function renderSwitcher(
  current: ProductExperience,
  props: {
    projectsCount?: number;
    feedbackCount?: number;
    onNavigate?: () => void;
  } = {},
) {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({
      initialEntries: [
        current === "projects"
          ? "/dashboard/workspace/workspace_1"
          : "/feedback/workspace_1",
      ],
    }),
  });
  return renderComponent(
    <RouterContextProvider router={router}>
      <ProductSwitcher
        workspaceId="workspace_1"
        userId="user_1"
        current={current}
        {...props}
      />
    </RouterContextProvider>,
  );
}

describe("ProductSwitcher", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("marks Projects active in Kaneo, shows a Feedback badge and restores saved Feedback routes", () => {
    recordProductPath(
      "user_1",
      "workspace_1",
      "feedback",
      "/feedback/workspace_1/conversations/queue",
    );
    const onNavigate = vi.fn();
    const view = renderSwitcher("projects", { feedbackCount: 3, onNavigate });
    const nav = view.getByRole("navigation", { name: "Switch experience" });
    const projects = within(nav).getByRole("link", { name: "Projects" });
    const feedback = within(nav).getByRole("link", { name: "Feedback 3" });

    expect(projects).toHaveAttribute("aria-current", "page");
    expect(projects).toHaveAttribute("aria-keyshortcuts", "Alt+1");
    expect(projects).toHaveAttribute(
      "href",
      "/dashboard/workspace/workspace_1",
    );
    expect(feedback).not.toHaveAttribute("aria-current");
    expect(feedback).toHaveAttribute("aria-keyshortcuts", "Alt+2");
    expect(feedback).toHaveAttribute(
      "href",
      "/feedback/workspace_1/conversations/queue",
    );
    expect(within(feedback).getByText("3")).toHaveClass("bg-foreground");

    fireEvent.click(feedback);
    expect(onNavigate).toHaveBeenCalledOnce();
    expect(readProductMemory("user_1", "workspace_1")?.active).toBe("feedback");
  });

  it("marks Feedback active in Quills, restores saved Projects routes and caps badges at 99+", () => {
    recordProductPath(
      "user_1",
      "workspace_1",
      "projects",
      "/dashboard/workspace/workspace_1/project/proj_1/board",
    );
    const view = renderSwitcher("feedback", { projectsCount: 120 });
    const nav = view.getByRole("navigation", { name: "Switch experience" });
    const projects = within(nav).getByRole("link", { name: "Projects 99+" });
    const feedback = within(nav).getByRole("link", { name: "Feedback" });

    expect(feedback).toHaveAttribute("aria-current", "page");
    expect(feedback).toHaveAttribute("href", "/feedback/workspace_1");
    expect(projects).not.toHaveAttribute("aria-current");
    expect(projects).toHaveAttribute(
      "href",
      "/dashboard/workspace/workspace_1/project/proj_1/board",
    );
  });
});
