import { describe, expect, it, vi } from "vite-plus/test";
import { press } from "../../test/actions";
import { renderComponent } from "../../test/render";
import { WorkItemLinkRow, type WorkItemLinkItem } from "./work-item-link-row";

const sampleLink: WorkItemLinkItem = {
  id: "wil_01test00000000000000000001",
  sourceType: "ticket",
  sourceId: "ticket_1",
  targetType: "task",
  targetId: "task_1",
  relation: "implements",
  externalState: "open",
  externalStateName: "In Progress",
  targetIsFinal: false,
  targetColumnId: "col_ip",
  syncMode: "both",
  lastSyncedRevision: "2",
  lastSyncedVersion: null,
  syncedAt: "2026-01-01T00:00:00.000Z",
  createdBy: null,
  actorType: "user",
  metadata: { externalDisplayId: "ENG-42" },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("WorkItemLinkRow", () => {
  it("renders peer type, state badge, sync selector, and calls onUnlink", () => {
    const onSyncModeChange = vi.fn();
    const onUnlink = vi.fn();
    const view = renderComponent(
      <WorkItemLinkRow
        link={sampleLink}
        currentNodeType="ticket"
        currentNodeId="ticket_1"
        canUpdate
        onSyncModeChange={onSyncModeChange}
        onUnlink={onUnlink}
      />,
    );
    expect(view.getByText("ENG-42")).toBeVisible();
    expect(view.getByText("In Progress")).toBeVisible();
    expect(
      view.getByRole("combobox", { name: "Sync mode for ENG-42" }),
    ).toBeVisible();
    press("Unlink ENG-42");
    expect(onUnlink).toHaveBeenCalledTimes(1);
  });

  it("hides mutation controls when canUpdate is false", () => {
    const view = renderComponent(
      <WorkItemLinkRow
        link={sampleLink}
        currentNodeType="ticket"
        currentNodeId="ticket_1"
        canUpdate={false}
        onSyncModeChange={vi.fn()}
        onUnlink={vi.fn()}
      />,
    );
    expect(
      view.queryByRole("combobox", { name: "Sync mode for ENG-42" }),
    ).toBeNull();
    expect(view.queryByRole("button", { name: "Unlink ENG-42" })).toBeNull();
  });
});
