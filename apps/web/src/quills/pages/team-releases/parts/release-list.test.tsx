import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ReleaseList } from "./release-list";

describe("ReleaseList", () => {
  it("renders releases and calls onSelect when clicked", () => {
    const onSelect = vi.fn();
    const view = renderComponent(
      <ReleaseList
        activeId="vrel_1"
        statusLabels={{ draft: "Draft", shipped: "Shipped" }}
        onSelect={onSelect}
        items={[
          {
            id: "vrel_1",
            version: "v1.0.0",
            title: "First launch",
            source: "manual",
            externalUrl: null,
            commitSha: null,
            taskIds: [],
            postIds: [],
            ticketIds: [],
            changelogEntryId: null,
            status: "draft",
            verifiedAt: "2026-12-01T00:00:00.000Z",
            approvedAt: null,
            shippedAt: null,
            createdAt: "2026-12-01T00:00:00.000Z",
            postCount: 2,
            ticketCount: 1,
            taskCount: 3,
            notifiedCount: 0,
          },
        ]}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /First launch/i }));
    expect(onSelect).toHaveBeenCalledWith("vrel_1");
  });
});
