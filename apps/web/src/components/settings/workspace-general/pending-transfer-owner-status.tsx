import { CopyIcon, XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";
import type { OwnershipTransferRecord } from "@/fetchers/workspace/ownership-transfer";
import { useCancelWorkspaceOwnershipTransfer } from "@/hooks/mutations/workspace/use-transfer-workspace-ownership";
import { formatDateMedium } from "@/lib/format";
import { toast } from "@/lib/toast";

type PendingTransferOwnerStatusProps = {
  workspaceId: string;
  workspaceName: string;
  transfer: OwnershipTransferRecord;
  confirmUrl: string | undefined;
};

export function PendingTransferOwnerStatus({
  workspaceId,
  workspaceName,
  transfer,
  confirmUrl,
}: PendingTransferOwnerStatusProps) {
  const { t } = useTranslation();
  const { mutateAsync: cancelTransfer, isPending } =
    useCancelWorkspaceOwnershipTransfer();
  const recipientName =
    transfer.toUser?.name || transfer.toUser?.email || transfer.toUserId || "";

  const handleCopy = async () => {
    if (!confirmUrl) return;
    try {
      await navigator.clipboard.writeText(confirmUrl);
      toast.success(
        t("settings:workspaceGeneral.transferOwnership.copiedLink"),
      );
    } catch {
      toast.error(
        t("settings:workspaceGeneral.transferOwnership.copyLinkError"),
      );
    }
  };

  const handleCancel = async () => {
    try {
      await cancelTransfer({ workspaceId, transferId: transfer.id });
      toast.success(
        t("settings:workspaceGeneral.transferOwnership.canceledToast"),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("settings:workspaceGeneral.transferOwnership.cancelError"),
      );
    }
  };

  return (
    <SettingsRow
      stack
      title={t(
        "settings:workspaceGeneral.transferOwnership.pendingStatusTitle",
      )}
      description={
        <span className="space-y-1 block">
          <span className="block">
            {t(
              "settings:workspaceGeneral.transferOwnership.pendingStatusDescription",
              {
                name: recipientName,
                workspace: workspaceName,
                expiresAt: formatDateMedium(transfer.expiresAt),
              },
            )}
          </span>
          {transfer.revokeOldOwnerTokens ? (
            <span className="block text-xs text-muted-foreground">
              {t(
                "settings:workspaceGeneral.transferOwnership.pendingStatusRevokeTokens",
              )}
            </span>
          ) : null}
        </span>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        {confirmUrl ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
          >
            <CopyIcon className="size-3.5" />
            {t("settings:workspaceGeneral.transferOwnership.copyLink")}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={handleCancel}
        >
          <XIcon className="size-3.5" />
          {isPending
            ? t("settings:workspaceGeneral.transferOwnership.canceling")
            : t("settings:workspaceGeneral.transferOwnership.cancelButton")}
        </Button>
      </div>
    </SettingsRow>
  );
}
