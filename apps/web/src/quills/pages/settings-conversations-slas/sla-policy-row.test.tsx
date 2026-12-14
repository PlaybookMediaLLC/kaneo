import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createSlaPolicyFixture } from "../../api/team/create-sla-policy.fixture";
import { renderComponent } from "../../test/render";
import { SlaPolicyRow } from "./sla-policy-row";

describe("SlaPolicyRow", () => {
  it("renders targets and disables archive when referenced by a live workflow", () => {
    const onEdit = vi.fn();
    const policy = createSlaPolicyFixture.ok({
      name: "VIP SLA",
      firstResponseTargetSecs: 900,
      pauseOnSnooze: true,
      usedByWorkflows: [{ id: "wf_1", name: "Triage", status: "live" }],
    });
    const view = renderComponent(
      <SlaPolicyRow
        policy={policy}
        canManage
        restoring={false}
        onEdit={onEdit}
        onArchive={vi.fn()}
        onRestore={vi.fn()}
      />,
    );
    expect(view.getByText("First response: 15m")).toBeVisible();
    expect(view.getByText("Live workflow: Triage")).toBeVisible();
    expect(view.getByRole("button", { name: "Archive" })).toBeDisabled();
    fireEvent.click(view.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledWith(policy);
  });

  it("calls onRestore for archived policies", () => {
    const onRestore = vi.fn();
    const policy = createSlaPolicyFixture.ok({
      name: "Old SLA",
      archivedAt: "2026-01-01T00:00:00.000Z",
    });
    const view = renderComponent(
      <SlaPolicyRow
        policy={policy}
        canManage
        restoring={false}
        onEdit={vi.fn()}
        onArchive={vi.fn()}
        onRestore={onRestore}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: "Restore" }));
    expect(onRestore).toHaveBeenCalledWith(policy);
  });
});
