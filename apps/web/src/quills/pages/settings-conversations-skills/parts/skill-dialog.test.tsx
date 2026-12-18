import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { SkillItem } from "../skill.type";
import { SkillDialog } from "./skill-dialog";

const existingSkill: SkillItem = {
  id: "skill_1",
  name: "Refund requests",
  whenToUse: "Customer asks for refund",
  instructions: "Check eligibility",
  assignments: { agent: true, copilot: false },
  allowedTools: ["issue_refund"],
  enabled: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("SkillDialog", () => {
  it("validates required fields and submits trimmed skill values via PortalForm", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const onOpenChange = vi.fn();
    const view = renderComponent(
      <SkillDialog
        open={true}
        skill={null}
        builtinTools={[]}
        connectorTools={[]}
        onOpenChange={onOpenChange}
        onSubmit={onSubmit}
      />,
    );

    expect(view.getByText("Create skill")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(view.getAllByRole("alert").length).toBeGreaterThan(0),
    );
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(view.getByLabelText("Skill name"), {
      target: { value: "  Escalations  " },
    });
    fireEvent.change(view.getByLabelText("When to use"), {
      target: { value: "  Urgent outage  " },
    });
    fireEvent.change(view.getByLabelText("Instructions"), {
      target: { value: "  Page engineering immediately  " },
    });

    fireEvent.click(view.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Escalations",
      whenToUse: "Urgent outage",
      instructions: "Page engineering immediately",
      assignments: { agent: false, copilot: true },
      allowedTools: [],
      enabled: true,
    });
  });

  it("populates existing skill fields and surfaces field errors from onSubmit", async () => {
    const onSubmit = vi.fn(async () => ({
      kind: "invalid" as const,
      issues: [
        { path: "name", message: "Another skill already uses this name." },
      ],
    }));
    const onOpenChange = vi.fn();
    const view = renderComponent(
      <SkillDialog
        open={true}
        skill={existingSkill}
        builtinTools={[]}
        connectorTools={[]}
        onOpenChange={onOpenChange}
        onSubmit={onSubmit}
      />,
    );

    expect(view.getByText("Edit skill")).toBeInTheDocument();
    expect(view.getByLabelText("Skill name")).toHaveValue("Refund requests");

    fireEvent.click(view.getByRole("button", { name: "Save" }));
    expect(await view.findByRole("alert")).toHaveTextContent(
      "Another skill already uses this name.",
    );

    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
