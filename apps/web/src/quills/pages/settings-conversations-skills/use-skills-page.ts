import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem, Viewer } from "../../core/types";
import { useCreateSkill } from "../../hooks/team/use-create-skill";
import { useDeleteSkill } from "../../hooks/team/use-delete-skill";
import { useListSkills } from "../../hooks/team/use-list-skills";
import { useUpdateSkill } from "../../hooks/team/use-update-skill";
import { toast } from "../../ui/upstream";
import type { SkillFormValues, SkillItem } from "./skill.type";

function useSkillActions(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const createSkill = useCreateSkill(viewer);
  const updateSkill = useUpdateSkill(viewer);
  const deleteSkill = useDeleteSkill(viewer);

  const saveSkill = async (
    editing: SkillItem | null,
    values: SkillFormValues,
  ) => {
    if (editing) {
      await updateSkill.mutateAsync({
        param: { workspaceId, skillId: editing.id },
        json: values,
      });
      toast.success(t("ai-studio.skills.updated"));
      return;
    }
    await createSkill.mutateAsync({ param: { workspaceId }, json: values });
    toast.success(t("ai-studio.skills.created"));
  };

  const toggleSkill = async (skill: SkillItem, enabled: boolean) => {
    try {
      await updateSkill.mutateAsync({
        param: { workspaceId, skillId: skill.id },
        json: { enabled },
      });
    } catch {
      toast.error(t("ai-studio.common.saveFailed"));
    }
  };

  const removeSkill = async (skill: SkillItem) => {
    await deleteSkill.mutateAsync({
      param: { workspaceId, skillId: skill.id },
    });
    toast.success(t("ai-studio.skills.deleted"));
  };

  return {
    saveSkill,
    toggleSkill,
    removeSkill,
    saving: createSkill.isPending || updateSkill.isPending,
    deleting: deleteSkill.isPending,
  };
}

export function useSkillsPage(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const skillsQuery = useListSkills({ param: { workspaceId } }, viewer);
  const actions = useSkillActions(workspaceId, viewer);
  const [editing, setEditing] = useState<SkillItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState<SkillItem | null>(null);

  const openEditor = (skill: SkillItem | null) => {
    setEditing(skill);
    setDialogOpen(true);
  };

  const handleSave = async (
    values: SkillFormValues,
  ): Promise<PortalProblem | void> => {
    try {
      await actions.saveSkill(editing, values);
      setDialogOpen(false);
    } catch (error) {
      const problem = error as Partial<PortalProblem> | null;
      if (problem?.kind === "conflict") {
        return {
          kind: "invalid",
          issues: [
            { path: "name", message: t("ai-studio.skills.nameConflict") },
          ],
        };
      }
      if (problem?.kind) return problem as PortalProblem;
      return { kind: "failed" };
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await actions.removeSkill(toDelete);
      setToDelete(null);
    } catch {
      toast.error(t("ai-studio.common.deleteFailed"));
    }
  };

  return {
    skillsQuery,
    editing,
    dialogOpen,
    setDialogOpen,
    toDelete,
    setToDelete,
    saving: actions.saving,
    deleting: actions.deleting,
    openCreate: () => openEditor(null),
    openEdit: (skill: SkillItem) => openEditor(skill),
    handleSave,
    handleToggle: actions.toggleSkill,
    handleDelete,
  };
}
