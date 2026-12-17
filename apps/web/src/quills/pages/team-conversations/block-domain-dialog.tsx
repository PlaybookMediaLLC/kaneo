import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useUpdateSpamFilterConfig } from "../../hooks/team/use-update-spam-filter-config";
import { useTeamRuntime } from "../../team/runtime";
import { teamHref } from "../../team/team-href";
import { ConfirmDialog } from "../../ui/upstream";

export type BlockDomainDialogProps = { domain: string; onClose: () => void };
export function BlockDomainDialog({ domain, onClose }: BlockDomainDialogProps) {
  const { t } = useTranslation("quills");
  const { viewer, workspaceId, permissions } = useTeamRuntime();
  const update = useUpdateSpamFilterConfig(viewer);
  if (!permissions.manageSettings) return null;
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("settings-conversations.moderation.blockTitle", { domain })}
      description={t("settings-conversations.moderation.domainsText")}
      pending={update.isPending}
      confirmLabel={t("settings-conversations.moderation.blockDomain")}
      onConfirm={() =>
        update.mutate(
          { param: { workspaceId }, json: { blockDomain: domain } },
          { onSuccess: onClose },
        )
      }
    >
      <Link
        className="text-sm underline"
        to={teamHref(workspaceId, "/settings/conversations/moderation")}
      >
        {t("settings-conversations.moderation.domains")}
      </Link>
      {update.error && (
        <p role="alert" className="text-sm text-destructive">
          {t("settings-conversations.moderation.domainProblem")}
        </p>
      )}
    </ConfirmDialog>
  );
}
