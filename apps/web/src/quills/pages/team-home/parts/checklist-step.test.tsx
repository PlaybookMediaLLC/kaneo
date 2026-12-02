import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { Rocket } from "lucide-react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ChecklistStep } from "./checklist-step";

function render(props: Partial<Parameters<typeof ChecklistStep>[0]> = {}) {
  return renderComponent(
    <RouterContextProvider
      router={createRouter({
        routeTree: createRootRoute(),
        history: createMemoryHistory(),
      })}
    >
      <ul>
        <ChecklistStep
          icon={Rocket}
          title="Launch step"
          text="Step description"
          done={false}
          canManage={true}
          onToggle={vi.fn()}
          links={[{ label: "Open settings", to: "/feedback/ws/settings" }]}
          {...props}
        />
      </ul>
    </RouterContextProvider>,
  );
}

describe("ChecklistStep", () => {
  it("renders checkbox and links for workspace managers", () => {
    const view = render();
    expect(
      view.getByRole("checkbox", { name: "Mark Launch step complete" }),
    ).toBeInTheDocument();
    expect(view.getByRole("link", { name: "Open settings" })).toHaveAttribute(
      "href",
      "/feedback/ws/settings",
    );
  });

  it("hides the write checkbox for non-admin teammates", () => {
    const view = render({ canManage: false });
    expect(view.queryByRole("checkbox")).toBeNull();
    expect(view.getByText("Launch step")).toBeVisible();
  });
});
