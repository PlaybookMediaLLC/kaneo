import { useTranslation } from "react-i18next";
import { Button, Input } from "../../../ui/upstream";

export interface RejectActionBarProps {
  reason: string;
  deciding: boolean;
  onReasonChange: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function RejectActionBar({
  reason,
  deciding,
  onReasonChange,
  onConfirm,
  onCancel,
}: RejectActionBarProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Input
        aria-label={t("ai-studio.pendingActions.rejectReason")}
        placeholder={t("ai-studio.pendingActions.rejectReasonPlaceholder")}
        maxLength={500}
        value={reason}
        onChange={(e) => onReasonChange(e.target.value)}
      />
      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={deciding}
          onClick={onConfirm}
        >
          {deciding
            ? t("ai-studio.pendingActions.rejecting")
            : t("ai-studio.pendingActions.confirmReject")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={deciding}
          onClick={onCancel}
        >
          {t("ai-studio.common.cancel")}
        </Button>
      </div>
    </div>
  );
}
