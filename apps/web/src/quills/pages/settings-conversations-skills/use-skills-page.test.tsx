import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createSkillFixture } from "../../api/team/create-skill.fixture";
import { deleteSkillFixture } from "../../api/team/delete-skill.fixture";
import { listSkillsFixture } from "../../api/team/list-skills.fixture";
import { updateSkillFixture } from "../../api/team/update-skill.fixture";
import type { Viewer } from "../../core/types";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { toast } from "../../ui/upstream";
import type { SkillItem } from "./skill.type";
import { useSkillsPage } from "./use-skills-page";

const viewer: Viewer = { kind: "user", id: "user_test_1" };

const refundSkill: SkillItem = {
  id: "skill_1",
  name: "Refund requests",
  whenToUse: "When a customer asks for a refund",
  instructions: "Verify receipt and issue refund.",
  assignments: { agent: true, copilot: true },
  allowedTools: ["issue_refund"],
  enabled: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("useSkillsPage", () => {
  it("creates, updates, toggles, and deletes skills", async () => {
    const api = mockApi();
    const success = vi.spyOn(toast, "success");
    api.reply(listSkillsFixture.ok({ items: [refundSkill] }));
    api.reply(createSkillFixture.ok({ id: "skill_2", name: "Escalation" }));
    api.reply(listSkillsFixture.ok({ items: [refundSkill] }));
    api.reply(updateSkillFixture.ok({ ...refundSkill, name: "Refunds v2" }));
    api.reply(listSkillsFixture.ok({ items: [refundSkill] }));
    api.reply(updateSkillFixture.ok({ ...refundSkill, enabled: false }));
    api.reply(listSkillsFixture.ok({ items: [refundSkill] }));
    api.reply(deleteSkillFixture.ok({ id: "skill_1" }));
    api.reply(listSkillsFixture.ok({ items: [] }));

    const view = renderQuillsHook(
      ({ workspaceId }: { workspaceId: string }) =>
        useSkillsPage(workspaceId, viewer),
      { initialProps: { workspaceId: "ws_1" } },
    );

    await waitFor(() =>
      expect(view.result.current.skillsQuery.isSuccess).toBe(true),
    );

    act(() => view.result.current.openCreate());
    expect(view.result.current.dialogOpen).toBe(true);
    expect(view.result.current.editing).toBeNull();

    await act(async () => {
      const problem = await view.result.current.handleSave({
        name: "Escalation",
        whenToUse: "VIP issue",
        instructions: "Page on-call",
        assignments: { agent: false, copilot: true },
        allowedTools: [],
        enabled: true,
      });
      expect(problem).toBeUndefined();
    });
    expect(view.result.current.dialogOpen).toBe(false);
    expect(api.calls("createQuillsSkill")).toHaveLength(1);
    expect(success).toHaveBeenCalledWith("Skill created.");

    act(() => view.result.current.openEdit(refundSkill));
    await act(async () => {
      await view.result.current.handleSave({
        name: "Refunds v2",
        whenToUse: refundSkill.whenToUse,
        instructions: refundSkill.instructions,
        assignments: refundSkill.assignments,
        allowedTools: refundSkill.allowedTools,
        enabled: true,
      });
    });
    expect(api.calls("updateQuillsSkill")).toHaveLength(1);

    await act(async () => {
      await view.result.current.handleToggle(refundSkill, false);
    });
    expect(api.calls("updateQuillsSkill")).toHaveLength(2);

    act(() => view.result.current.setToDelete(refundSkill));
    await act(async () => {
      await view.result.current.handleDelete();
    });
    expect(api.calls("deleteQuillsSkill")).toHaveLength(1);
    expect(view.result.current.toDelete).toBeNull();
  });

  it("maps name conflict to a field-level problem and toasts on toggle or delete errors", async () => {
    const api = mockApi();
    const errorToast = vi.spyOn(toast, "error");
    api.reply(listSkillsFixture.ok({ items: [refundSkill] }));
    api.reply({ message: "Conflict" }, 409);
    api.reply({ message: "Server error" }, 500);
    api.reply({ message: "Server error" }, 500);

    const view = renderQuillsHook(
      ({ workspaceId }: { workspaceId: string }) =>
        useSkillsPage(workspaceId, viewer),
      { initialProps: { workspaceId: "ws_1" } },
    );

    await waitFor(() =>
      expect(view.result.current.skillsQuery.isSuccess).toBe(true),
    );

    act(() => view.result.current.openCreate());
    await act(async () => {
      const problem = await view.result.current.handleSave({
        name: "Refund requests",
        whenToUse: "Duplicate",
        instructions: "Steps",
        assignments: { agent: false, copilot: true },
        allowedTools: [],
        enabled: true,
      });
      expect(problem).toEqual({
        kind: "invalid",
        issues: [
          { path: "name", message: "Another skill already uses this name." },
        ],
      });
    });

    await act(async () => {
      await view.result.current.handleToggle(refundSkill, false);
    });
    expect(errorToast).toHaveBeenCalledWith(
      "Could not save changes. Please try again.",
    );

    act(() => view.result.current.setToDelete(refundSkill));
    await act(async () => {
      await view.result.current.handleDelete();
    });
    expect(errorToast).toHaveBeenCalledWith(
      "Could not delete item. Please try again.",
    );
  });
});
