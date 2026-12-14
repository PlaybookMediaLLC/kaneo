import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createSlaPolicyFixture } from "../../../api/team/create-sla-policy.fixture";
import { renderComponent } from "../../../test/render";
import { SlaPolicyTabs } from "./sla-policy-tabs";

describe("SlaPolicyTabs", () => {
  it("switches between active and archived tabs and renders empty states", () => {
    const active = createSlaPolicyFixture.ok({ id: "s1", name: "Active SLA" });
    const view = renderComponent(
      <SlaPolicyTabs
        activePolicies={[active]}
        archivedPolicies={[]}
        canManage
        restoring={false}
        onEdit={vi.fn()}
        onArchive={vi.fn()}
        onRestore={vi.fn()}
      />,
    );
    expect(view.getByText("Active SLA")).toBeVisible();
    fireEvent.click(view.getByRole("tab", { name: "Archived (0)" }));
    expect(view.getByText("No archived SLA policies")).toBeVisible();
  });
});
