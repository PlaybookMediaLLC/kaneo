import { TypeRow } from "./type-row";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { Button, SettingsCard } from "../../ui/upstream";
import { useListTicketTypes } from "../../hooks/team/use-list-ticket-types";
import { useArchiveTicketType } from "../../hooks/team/use-archive-ticket-type";
import { useRestoreTicketType } from "../../hooks/team/use-restore-ticket-type";
import { useUpdateTicketType } from "../../hooks/team/use-update-ticket-type";
import { TypeEditor } from "./type-editor";
import type { TicketType } from "./ticket-form";

export function TicketTypes() {
  const { viewer, workspaceId } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const types = useListTicketTypes(
    { param: { workspaceId }, query: { includeArchived: "true" } },
    viewer,
  );
  const archive = useArchiveTicketType(viewer);
  const restore = useRestoreTicketType(viewer);
  const update = useUpdateTicketType(viewer);
  const [editing, edit] = useState<TicketType | "new" | null>(null);
  const pending = archive.isPending || restore.isPending || update.isPending;
  const error = archive.error ?? restore.error ?? update.error;
  function reset() {
    archive.reset();
    restore.reset();
    update.reset();
  }
  if (editing)
    return (
      <TypeEditor
        item={editing === "new" ? undefined : editing}
        close={() => edit(null)}
      />
    );
  return (
    <TeamStateView
      loading={types.isLoading}
      problem={types.error}
      onRetry={() => void types.refetch()}
    >
      <div className="space-y-3">
        <Button size="sm" disabled={pending} onClick={() => edit("new")}>
          {t("ticketForms.addType")}
        </Button>
        {error && (
          <TeamStateView problem={error} onRetry={reset}>
            {null}
          </TeamStateView>
        )}
        {!types.data?.items.length ? (
          <p role="status">{t("ticketForms.empty")}</p>
        ) : (
          <SettingsCard>
            {types.data.items.map((item) => {
              const param = { workspaceId, ticketTypeId: item.id };
              return (
                <TypeRow
                  key={item.id}
                  item={item}
                  pending={pending}
                  edit={edit}
                  promote={() => {
                    reset();
                    update.mutate({ param, json: { isDefault: true } });
                  }}
                  archive={() => {
                    reset();
                    archive.mutate({ param });
                  }}
                  restore={() => {
                    reset();
                    restore.mutate({ param });
                  }}
                />
              );
            })}
          </SettingsCard>
        )}
      </div>
    </TeamStateView>
  );
}
