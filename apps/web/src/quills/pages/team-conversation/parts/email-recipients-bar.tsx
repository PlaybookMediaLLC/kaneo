import { useTranslation } from "react-i18next";
import { RecipientChipInput } from "./recipient-chip-input";

export interface EmailRecipientsBarProps {
  to: readonly string[];
  cc: readonly string[];
  bcc: readonly string[];
  disabled: boolean;
  onToChange: (values: string[]) => void;
  onCcChange: (values: string[]) => void;
  onBccChange: (values: string[]) => void;
}

export function EmailRecipientsBar({
  to,
  cc,
  bcc,
  disabled,
  onToChange,
  onCcChange,
  onBccChange,
}: EmailRecipientsBarProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="mb-1.5 overflow-hidden rounded-lg border border-border bg-card">
      <RecipientChipInput
        label={t("team-conversations.mailbox.to")}
        values={to}
        disabled={disabled}
        onChange={onToChange}
      />
      <RecipientChipInput
        label={t("team-conversations.mailbox.cc")}
        values={cc}
        disabled={disabled}
        onChange={onCcChange}
      />
      <RecipientChipInput
        label={t("team-conversations.mailbox.bcc")}
        values={bcc}
        disabled={disabled}
        onChange={onBccChange}
      />
    </div>
  );
}
