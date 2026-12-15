import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { SetupChecklistRow } from "./setup-checklist-row";

function renderRow(ui: React.ReactElement) {
  return renderComponent(
    <RouterContextProvider
      router={createRouter({
        routeTree: createRootRoute(),
        history: createMemoryHistory(),
      })}
    >
      <ul>{ui}</ul>
    </RouterContextProvider>,
  );
}

describe("SetupChecklistRow", () => {
  it("renders a deep link with completion status when `to` is provided", () => {
    const view = renderRow(
      <SetupChecklistRow
        label="Connect inbound email"
        done
        to="/feedback/ws_1/settings/conversations/email"
        search={{ from: "setup" }}
        hash="inbound"
      />,
    );
    const link = view.getByRole("link", { name: /Connect inbound email/ });
    expect(link).toHaveAttribute(
      "href",
      "/feedback/ws_1/settings/conversations/email?from=setup#inbound",
    );
    expect(link).toHaveTextContent("Done");
  });

  it("renders a read-only row with no link or button when neither `to` nor `onAction` is given", () => {
    const view = renderRow(
      <SetupChecklistRow label="Verify a sending domain" done={false} />,
    );
    expect(view.getByText("Verify a sending domain")).toBeVisible();
    expect(view.queryByRole("link")).toBeNull();
    expect(view.queryByRole("button")).toBeNull();
  });

  it("renders a button with shortcut badge when `onAction` is provided", () => {
    const onAction = vi.fn();
    const view = renderRow(
      <SetupChecklistRow
        label="Press ⌘K"
        done={false}
        shortcut="⌘K"
        onAction={onAction}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /Press ⌘K/ }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(view.getByText("⌘K")).toBeVisible();
  });
});
