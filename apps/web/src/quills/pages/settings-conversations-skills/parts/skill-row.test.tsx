import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { SkillItem } from "../skill.type";
import { SkillRow } from "./skill-row";

const sampleSkill: SkillItem = {
  id: "skill_1",
  name: "Refund requests",
  whenToUse: "When a customer asks for a refund",
  instructions: "Check eligibility and refund.",
  assignments: { agent: true, copilot: true },
  allowedTools: ["issue_refund", "send_receipt"],
  enabled: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("SkillRow", () => {
  it("renders badges, toggles enabled state, and triggers edit/delete actions", async () => {
    const onToggle = vi.fn(async () => undefined);
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const view = renderComponent(
      <SkillRow
        skill={sampleSkill}
        canManage={true}
        onToggle={onToggle}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    expect(view.getByText("Refund requests")).toBeInTheDocument();
    expect(view.getByText("Customer Agent")).toBeInTheDocument();
    expect(view.getByText("Copilot")).toBeInTheDocument();
    expect(view.getByText("2 tools")).toBeInTheDocument();

    fireEvent.click(view.getByRole("switch", { name: "Refund requests" }));
    await waitFor(() =>
      expect(onToggle).toHaveBeenCalledWith(sampleSkill, false),
    );

    fireEvent.click(view.getByRole("button", { name: "Actions" }));
    fireEvent.click(await view.findByRole("menuitem", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledWith(sampleSkill);

    fireEvent.click(view.getByRole("button", { name: "Actions" }));
    fireEvent.click(await view.findByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith(sampleSkill);
  });

  it("shows unrestricted badge and hides actions menu when viewer cannot manage", () => {
    const view = renderComponent(
      <SkillRow
        skill={{
          ...sampleSkill,
          assignments: { agent: false, copilot: false },
          allowedTools: [],
        }}
        canManage={false}
        onToggle={vi.fn(async () => undefined)}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(view.getByText("All tools")).toBeInTheDocument();
    expect(
      view.getByRole("switch", { name: "Refund requests" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(view.queryByRole("button", { name: "Actions" })).toBeNull();
  });
});
