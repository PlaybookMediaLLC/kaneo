import { CheckIcon, CrownIcon, XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  useConfirmWorkspaceOwnershipTransfer,
  useDeclineWorkspaceOwnershipTransfer,
} from "@/hooks/mutations/workspace/use-transfer-workspace-ownership";
import useWorkspaceOwnershipTransfer from "@/hooks/queries/workspace/use-workspace-ownership-transfer";
import { formatDateMedium } from "@/lib/format";
import { toast } from "@/lib/toast";

type PendingOwnershipTransferBannerProps = {
  workspaceId: string | undefined;
  workspaceName: string;
  currentUserId: string | undefined;
};

export function PendingOwnershipTransferBanner({
  workspaceId,
  workspaceName,
  currentUserId,
}: PendingOwnershipTransferBannerProps) {
  const { t } = useTranslation();
  const { data } = useWorkspaceOwnershipTransfer(workspaceId, currentUserId);
  const { mutateAsync: confirmTransfer, isPending: isConfirming } =
    useConfirmWorkspaceOwnershipTransfer();
  const { mutateAsync: declineTransfer, isPending: isDeclining } =
    useDeclineWorkspaceOwnershipTransfer();

  const transfer =
    data?.transfer?.status === "pending" &&
    data.transfer.toUserId === currentUserId
      ? data.transfer
      : null;

  if (!transfer || !workspaceId) {
    return null;
  }

  const initiatorName =
    transfer.fromUser?.name ||
    transfer.fromUser?.email ||
    transfer.fromUserId ||
    "";
  const busy = isConfirming || isDeclining;

  const handleConfirm = async () => {
    try {
      await confirmTransfer({ workspaceId, transferId: transfer.id });
      toast.success(
        t("settings:workspaceGeneral.transferOwnership.acceptedToast", {
          workspace: workspaceName,
        }),
        { icon: CrownIcon },
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("settings:workspaceGeneral.transferOwnership.acceptError"),
      );
    }
  };

  const handleDecline = async () => {
    try {
      await declineTransfer({ workspaceId, transferId: transfer.id });
      toast.success(
        t("settings:workspaceGeneral.transferOwnership.declinedToast"),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("settings:workspaceGeneral.transferOwnership.declineError"),
      );
    }
  };

  return (
    <Alert>
      <CrownIcon className="size-4" />
      <AlertTitle>
        {t("settings:workspaceGeneral.transferOwnership.bannerTitle")}
      </AlertTitle>
      <AlertDescription className="space-y-3">
        <p>
          {t("settings:workspaceGeneral.transferOwnership.bannerDescription", {
            name: initiatorName,
            workspace: workspaceName,
            expiresAt: formatDateMedium(transfer.expiresAt),
          })}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={handleConfirm}
          >
            <CheckIcon className="size-3.5" />
            {isConfirming
              ? t("settings:workspaceGeneral.transferOwnership.accepting")
              : t("settings:workspaceGeneral.transferOwnership.acceptButton")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={handleDecline}
          >
            <XIcon className="size-3.5" />
            {isDeclining
              ? t("settings:workspaceGeneral.transferOwnership.declining")
              : t("settings:workspaceGeneral.transferOwnership.declineButton")}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
