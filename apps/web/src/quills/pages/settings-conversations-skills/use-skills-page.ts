import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { SkillItem } from "../../api/team/skills";
import type { PortalProblem, Viewer } from "../../core/types";
import {
  useCreateSkill,
  useDeleteSkill,
  useListSkills,
  useUpdateSkill,
} from "../../hooks/team/use-skills";
import { toast } from "../../ui/upstream";
import type { SkillFormValues } from "./parts/skill-dialog";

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
  const [formError, setFormError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<SkillItem | null>(null);

  const openEditor = (skill: SkillItem | null) => {
    setEditing(skill);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async (values: SkillFormValues) => {
    setFormError(null);
    try {
      await actions.saveSkill(editing, values);
      setDialogOpen(false);
    } catch (error) {
      const kind = (error as Partial<PortalProblem> | null)?.kind;
      setFormError(
        kind === "conflict"
          ? t("ai-studio.skills.nameConflict")
          : t("ai-studio.common.saveFailed"),
      );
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
    formError,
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
