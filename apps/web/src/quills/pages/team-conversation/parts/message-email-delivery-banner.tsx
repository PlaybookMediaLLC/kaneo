import { AlertTriangle, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../ui/upstream";

export interface MessageEmailDeliveryBannerProps {
  errorText?: string | null;
  canRetry: boolean;
  retrying: boolean;
  onRetry: () => void;
}

/** Alert banner shown when an outbound email reply failed delivery, with a retry action for editors. */
export function MessageEmailDeliveryBanner({
  errorText,
  canRetry,
  retrying,
  onRetry,
}: MessageEmailDeliveryBannerProps) {
  const { t } = useTranslation("quills");
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-destructive"
    >
      <span className="inline-flex items-center gap-1.5">
        <AlertTriangle className="size-3.5" aria-hidden="true" />
        {errorText || t("team-conversations.mailbox.deliveryFailed")}
      </span>
      {canRetry ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={retrying}
          onClick={onRetry}
        >
          <RotateCcw className="size-3" aria-hidden="true" />
          {t("team-conversations.mailbox.retrySend")}
        </Button>
      ) : null}
    </div>
  );
}
