import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { useSetBoardDelivery } from "../../../hooks/team/use-set-board-delivery";
import { useTeamRuntime } from "../../../team/runtime";
import { FormSelect } from "../../../ui/form-select";
import { PortalForm } from "../../../ui/portal-form";
import { toast, useGetProjects } from "../../../ui/upstream";

const schema = z.object({
  boardId: z.string().min(1),
  projectId: z.string().min(1),
});
type Values = z.infer<typeof schema>;

export interface DeliveryQuickLinkProps {
  workspaceId: string;
  boards: readonly { id: string; name: string }[];
  onLinked: () => void;
}

/**
 * Links a feedback board's delivery project via `PUT /quills/{workspaceId}/boards/{boardId}/delivery`
 * (`boards.settings.delivery`, never `board_projects`).
 */
export function DeliveryQuickLink({
  workspaceId,
  boards,
  onLinked,
}: DeliveryQuickLinkProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const projects = useGetProjects({ workspaceId });
  const setDelivery = useSetBoardDelivery(team.viewer);
  const openProjects = (projects.data ?? []).filter((p) => !p.archivedAt);
  if (!boards.length) return null;
  if (projects.isLoading) {
    return (
      <p role="status" className="mt-2 text-xs text-muted-foreground">
        {t("team.home.start.deliveryLoading")}
      </p>
    );
  }
  if (!openProjects.length) {
    return (
      <p className="mt-2 text-xs text-muted-foreground">
        {t("team.home.start.deliveryNoProjects")}
      </p>
    );
  }

  const submit = async (values: Values): Promise<PortalProblem | void> => {
    try {
      await setDelivery.mutateAsync({
        param: { workspaceId, boardId: values.boardId },
        json: {
          projectId: values.projectId,
          columnId: null,
          priority: "medium",
          triggerStatusId: null,
        },
      });
      toast.success(t("team.home.start.deliverySaved"));
      onLinked();
    } catch (error) {
      return error as PortalProblem;
    }
  };

  return (
    <div className="mt-2 rounded-md border border-border bg-muted/30 p-3">
      <PortalForm<Values>
        schema={schema}
        defaultValues={{
          boardId: boards[0]!.id,
          projectId: openProjects[0]!.id,
        }}
        submitKey="team.home.start.deliverySave"
        onSubmit={submit}
      >
        {(form) => (
          <div className="grid gap-2 sm:grid-cols-2">
            <FormSelect
              control={form.control}
              name="boardId"
              label={t("team.home.start.deliveryBoard")}
              options={boards.map((b) => ({ value: b.id, label: b.name }))}
            />
            <FormSelect
              control={form.control}
              name="projectId"
              label={t("team.home.start.deliveryProject")}
              options={openProjects.map((p) => ({
                value: p.id,
                label: p.name,
              }))}
            />
          </div>
        )}
      </PortalForm>
    </div>
  );
}
