import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import { Button, SettingsPage } from "../../ui/upstream";
import { TicketTypes } from "./ticket-types";
import { TicketStatuses } from "./ticket-statuses";
import { StageLabels } from "./stage-labels";
export interface SettingsTicketTypesPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}
export function SettingsTicketTypesPage({
  workspaceId,
}: SettingsTicketTypesPageProps) {
  const team = useTeamRuntime();
  const { t } = useTranslation("quills");
  const [page, select] = useState("types");
  const choices = [
    ["types", t("ticketForms.types")],
    ["statuses", t("ticketForms.statuses")],
    ["labels", t("ticketForms.labels")],
  ] as const;
  return (
    <PageFrame titleKey="ticketForms.title" variant="app" landmark={false}>
      <SettingsPage
        title={t("ticketForms.title")}
        description={t("ticketForms.subtitle")}
      >
        <TeamStateView
          loading={team.permissionsLoading}
          problem={
            team.permissions.manageSettings ? null : { kind: "noAccess" }
          }
        >
          <div
            key={JSON.stringify([workspaceId, team.viewer])}
            className="space-y-6"
          >
            <div className="flex flex-wrap gap-1">
              {choices.map(([id, label]) => (
                <Button
                  key={id}
                  size="sm"
                  variant={page === id ? "secondary" : "ghost"}
                  aria-pressed={page === id}
                  onClick={() => select(id)}
                >
                  {label}
                </Button>
              ))}
            </div>
            {page === "types" ? (
              <TicketTypes />
            ) : page === "statuses" ? (
              <TicketStatuses />
            ) : (
              <StageLabels />
            )}
          </div>
        </TeamStateView>
      </SettingsPage>
    </PageFrame>
  );
}
