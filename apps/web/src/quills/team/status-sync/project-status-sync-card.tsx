import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, SettingsCard, SettingsSection } from "../../ui/upstream";
import { useTeamRuntime } from "../runtime";
import { ProjectStatusMapDialog } from "./project-status-map-dialog";

export interface ProjectStatusSyncCardProps {
  workspaceId: string;
}

/** Settings card opening the Project Status Map dialog for closed-loop sync (#297). */
export function ProjectStatusSyncCard({
  workspaceId,
}: ProjectStatusSyncCardProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const [open, setOpen] = useState(false);

  return (
    <SettingsSection title={t("settings-product.statusSync.title")}>
      <SettingsCard>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="max-w-xl text-sm text-muted-foreground">
            {t("settings-product.statusSync.description")}
          </p>
          <Button
            size="sm"
            variant="outline"
            disabled={!team.permissions.manageSettings}
            onClick={() => setOpen(true)}
          >
            {t("settings-product.statusSync.title")}
          </Button>
        </div>
      </SettingsCard>
      {open ? (
        <ProjectStatusMapDialog
          workspaceId={workspaceId}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </SettingsSection>
  );
}
