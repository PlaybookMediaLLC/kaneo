import { CrownIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import { SettingsRow } from "@/components/settings/settings-row";
import { OwnershipApiKeysReview } from "@/components/settings/workspace-general/ownership-api-keys-review";
import { PendingTransferOwnerStatus } from "@/components/settings/workspace-general/pending-transfer-owner-status";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import useTransferWorkspaceOwnership from "@/hooks/mutations/workspace/use-transfer-workspace-ownership";
import useWorkspaceOwnershipTransfer from "@/hooks/queries/workspace/use-workspace-ownership-transfer";
import { toast } from "@/lib/toast";

type OwnershipCandidate = {
  id: string;
  userId: string;
  user: { name: string; email: string };
};

type TransferOwnershipRowProps = {
  workspaceId: string | undefined;
  workspaceName: string;
  currentUserId: string | undefined;
  candidates: OwnershipCandidate[];
};

function CandidateSelect({
  candidates,
  selected,
  selectedUserId,
  onSelect,
}: {
  candidates: OwnershipCandidate[];
  selected: OwnershipCandidate | undefined;
  selectedUserId: string;
  onSelect: (userId: string) => void;
}) {
  const { t } = useTranslation();
  const selectedName = selected
    ? selected.user.name || selected.user.email
    : "";
  return (
    <Select
      value={selectedUserId}
      onValueChange={(value) => {
        if (typeof value === "string") onSelect(value);
      }}
      disabled={candidates.length === 0}
    >
      <SelectTrigger
        size="sm"
        className="sm:w-48"
        aria-label={t(
          "settings:workspaceGeneral.transferOwnership.pickerLabel",
        )}
      >
        <SelectValue
          placeholder={t(
            "settings:workspaceGeneral.transferOwnership.pickerPlaceholder",
          )}
        >
          {selected ? selectedName : null}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {candidates.map((member) => (
          <SelectItem key={member.userId} value={member.userId}>
            {member.user.name} ({member.user.email})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function TransferOwnershipRow({
  workspaceId,
  workspaceName,
  currentUserId,
  candidates,
}: TransferOwnershipRowProps) {
  const { t } = useTranslation();
  const [selectedUserId, setSelectedUserId] = useState("");
  const [open, setOpen] = useState(false);
  const [revokeTokens, setRevokeTokens] = useState(false);
  const { data: transferState } = useWorkspaceOwnershipTransfer(
    workspaceId,
    currentUserId,
  );
  const { mutateAsync: initiateTransfer, isPending } =
    useTransferWorkspaceOwnership();

  const pendingTransfer =
    transferState?.transfer?.status === "pending" &&
    transferState.transfer.fromUserId === currentUserId
      ? transferState.transfer
      : null;

  if (pendingTransfer && workspaceId) {
    return (
      <PendingTransferOwnerStatus
        workspaceId={workspaceId}
        workspaceName={workspaceName}
        transfer={pendingTransfer}
        confirmUrl={transferState?.confirmUrl}
      />
    );
  }

  const selected = candidates.find((m) => m.userId === selectedUserId);
  const selectedName = selected
    ? selected.user.name || selected.user.email
    : "";

  const handleTransfer = async () => {
    if (!workspaceId || !selected) return;
    try {
      const result = await initiateTransfer({
        workspaceId,
        toUserId: selected.userId,
        revokeOldOwnerTokens: revokeTokens,
      });
      toast.success(
        result.emailSent
          ? t("settings:workspaceGeneral.transferOwnership.initiatedToast")
          : t(
              "settings:workspaceGeneral.transferOwnership.initiatedNoEmailToast",
            ),
        { icon: CrownIcon },
      );
      setOpen(false);
      setSelectedUserId("");
      setRevokeTokens(false);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("settings:workspaceGeneral.transferOwnership.toastError"),
      );
    }
  };

  return (
    <SettingsRow
      stack
      title={t("settings:workspaceGeneral.transferOwnership.title")}
      description={
        candidates.length > 0
          ? t("settings:workspaceGeneral.transferOwnership.pickerHint")
          : t("settings:workspaceGeneral.transferOwnership.noEligibleMembers")
      }
    >
      <CandidateSelect
        candidates={candidates}
        selected={selected}
        selectedUserId={selectedUserId}
        onSelect={setSelectedUserId}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!selected || isPending}
        onClick={() => setOpen(true)}
      >
        {t("settings:workspaceGeneral.transferOwnership.button")}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        destructive={false}
        title={t("settings:workspaceGeneral.transferOwnership.dialogTitle")}
        description={t(
          "settings:workspaceGeneral.transferOwnership.dialogDescription",
          { name: selectedName, workspace: workspaceName },
        )}
        confirmLabel={t("settings:workspaceGeneral.transferOwnership.confirm")}
        pendingLabel={t(
          "settings:workspaceGeneral.transferOwnership.transferring",
        )}
        pending={isPending}
        confirmDisabled={!selected}
        onConfirm={handleTransfer}
      >
        <OwnershipApiKeysReview
          apiKeys={transferState?.activeApiKeys ?? []}
          revokeOldOwnerTokens={revokeTokens}
          onRevokeChange={setRevokeTokens}
        />
      </ConfirmDialog>
    </SettingsRow>
  );
}
