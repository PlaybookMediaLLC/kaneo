import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusSubscribersList } from "./status-subscribers-list";

describe("StatusSubscribersList", () => {
  it("renders empty message when no subscribers match", () => {
    const view = renderComponent(
      <StatusSubscribersList subscribers={[]} onRemove={vi.fn()} />,
    );
    expect(view.getByText(/No subscribers found\./i)).toBeInTheDocument();
  });

  it("lists subscribers and triggers remove for active entries", () => {
    const onRemove = vi.fn();
    const view = renderComponent(
      <StatusSubscribersList
        subscribers={[
          {
            id: "sub_1",
            principalId: "pr_1",
            displayName: "Ada",
            email: "ada@example.com",
            scope: "page",
            componentIds: [],
            source: "admin",
            unsubscribedAt: null,
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ]}
        onRemove={onRemove}
      />,
    );
    expect(view.getByText("ada@example.com")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: /Delete/i }));
    expect(onRemove).toHaveBeenCalledWith("pr_1");
  });
});
