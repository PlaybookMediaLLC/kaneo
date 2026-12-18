import { ShieldBan } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";

export type BlockKind = "email_domain" | "ip_cidr" | "visitor_principal";

const BLOCK_PLACEHOLDER: Record<BlockKind, string> = {
  email_domain: "spam-domain.example",
  ip_cidr: "203.0.113.10/32",
  visitor_principal: "principal_01...",
};

export interface SpamBlockToolbarProps {
  saving: boolean;
  onAdd: (entry: {
    kind: BlockKind;
    value: string;
    reason?: string;
  }) => Promise<boolean>;
}

export function SpamBlockToolbar({ saving, onAdd }: SpamBlockToolbarProps) {
  const { t } = useTranslation("quills");
  const [kind, setKind] = useState<BlockKind>("email_domain");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");

  const submit = async () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    const ok = await onAdd({
      kind,
      value: trimmed,
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    });
    if (ok) {
      setValue("");
      setReason("");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={kind}
        onValueChange={(v) => {
          if (v) setKind(v as BlockKind);
        }}
      >
        <SelectTrigger
          className="w-36"
          aria-label={t("settings-conversations.moderation.blockKindLabel")}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="email_domain">
            {t("settings-conversations.moderation.kindEmailDomain")}
          </SelectItem>
          <SelectItem value="ip_cidr">
            {t("settings-conversations.moderation.kindIpCidr")}
          </SelectItem>
          <SelectItem value="visitor_principal">
            {t("settings-conversations.moderation.kindVisitor")}
          </SelectItem>
        </SelectContent>
      </Select>
      <Input
        className="w-48"
        aria-label={t("settings-conversations.moderation.blockValueLabel")}
        placeholder={BLOCK_PLACEHOLDER[kind]}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <Input
        className="w-40"
        aria-label={t("settings-conversations.moderation.blockReasonLabel")}
        placeholder={t("settings-conversations.moderation.blockReason")}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <Button
        type="button"
        size="sm"
        disabled={saving || !value.trim()}
        onClick={() => void submit()}
      >
        <ShieldBan className="size-3.5" aria-hidden="true" />
        {t("settings-conversations.moderation.blockAction")}
      </Button>
    </div>
  );
}
