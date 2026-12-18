import { z } from "zod";
import { PortalForm } from "../../ui/portal-form";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { Input, Label } from "../../ui/upstream";
import { useGetTicketStageLabels } from "../../hooks/team/use-get-ticket-stage-labels";
import { useSetTicketStageLabels } from "../../hooks/team/use-set-ticket-stage-labels";
import { stages } from "./ticket-form";

export function StageLabels() {
  const { t } = useTranslation("quills");
  const { viewer, workspaceId } = useTeamRuntime();
  const param = { workspaceId };
  const labels = useGetTicketStageLabels({ param }, viewer);
  const save = useSetTicketStageLabels(viewer);
  const captions = {
    received: t("ticketForms.received"),
    in_progress: t("ticketForms.progress"),
    awaiting_requester: t("ticketForms.waiting"),
    resolved: t("ticketForms.resolved"),
  };
  return (
    <TeamStateView
      problem={labels.error}
      loading={labels.isLoading}
      onRetry={() => void labels.refetch()}
    >
      {labels.data && (
        <PortalForm<Record<(typeof stages)[number], string>>
          key={JSON.stringify(labels.data)}
          defaultValues={labels.data}
          schema={z.object({
            received: z.string().trim().min(1),
            in_progress: z.string().trim().min(1),
            awaiting_requester: z.string().trim().min(1),
            resolved: z.string().trim().min(1),
          })}
          submitKey="ticketForms.save"
          onSubmit={async (json) => {
            await save.mutateAsync({ param, json });
          }}
        >
          {(form) => (
            <>
              {stages.map((stage) => (
                <Label key={stage} className="grid gap-1">
                  {captions[stage]}
                  <Input
                    {...form.register(stage, { onChange: () => save.reset() })}
                    maxLength={60}
                    required
                    disabled={save.isPending}
                  />
                  {form.formState.errors[stage]?.message && (
                    <span role="alert">
                      {form.formState.errors[stage]?.message}
                    </span>
                  )}
                </Label>
              ))}
              {save.isSuccess && <p role="status">{t("ticketForms.saved")}</p>}
            </>
          )}
        </PortalForm>
      )}
    </TeamStateView>
  );
}
