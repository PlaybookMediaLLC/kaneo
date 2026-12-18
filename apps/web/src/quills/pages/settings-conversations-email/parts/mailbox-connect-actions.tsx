import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";

export interface MailboxConnectActionsProps {
  canCreateShared: boolean;
  effectiveKind: "shared" | "private";
  onKindChange: (kind: "shared" | "private") => void;
  oauthPending: boolean;
  startingProvider: "gmail" | "microsoft365" | null;
  onGmail: () => void;
  onM365: () => void;
  onImap: () => void;
}

export function MailboxConnectActions({
  canCreateShared,
  effectiveKind,
  onKindChange,
  oauthPending,
  startingProvider,
  onGmail,
  onM365,
  onImap,
}: MailboxConnectActionsProps) {
  const { t } = useTranslation("quills");
  const scopeItems = [
    {
      value: "shared",
      label: t("settings-conversations.email.mailboxes.shared"),
    },
    {
      value: "private",
      label: t("settings-conversations.email.mailboxes.private"),
    },
  ];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {canCreateShared ? (
        <Select
          items={scopeItems}
          value={effectiveKind}
          onValueChange={(value) => {
            if (value === "shared" || value === "private") onKindChange(value);
          }}
        >
          <SelectTrigger
            size="sm"
            aria-label={t("settings-conversations.email.mailboxes.accountKind")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {scopeItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      ) : null}
      <Button
        variant="secondary"
        size="sm"
        disabled={oauthPending && startingProvider !== "gmail"}
        loading={oauthPending && startingProvider === "gmail"}
        onClick={onGmail}
      >
        {t("settings-conversations.email.mailboxes.connectGmail")}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        disabled={oauthPending && startingProvider !== "microsoft365"}
        loading={oauthPending && startingProvider === "microsoft365"}
        onClick={onM365}
      >
        {t("settings-conversations.email.mailboxes.connectM365")}
      </Button>
      <Button variant="outline" size="sm" onClick={onImap}>
        <Plus className="size-3.5" aria-hidden="true" />
        {t("settings-conversations.email.mailboxes.connectImap")}
      </Button>
    </div>
  );
}
