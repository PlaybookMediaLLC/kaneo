import { Plus } from "lucide-react";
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
import type { IdentityKind } from "../use-contact-identities";

export interface AddIdentityBarProps {
  onAdd: (kind: IdentityKind, value: string) => Promise<boolean>;
}

export function AddIdentityBar({ onAdd }: AddIdentityBarProps) {
  const { t } = useTranslation("quills");
  const [kind, setKind] = useState<IdentityKind>("email");
  const [value, setValue] = useState("");
  return (
    <div className="flex items-center gap-1.5 pt-1">
      <Select value={kind} onValueChange={(v) => setKind(v as IdentityKind)}>
        <SelectTrigger
          aria-label={t("team-members.identities.typeLabel")}
          className="h-8 w-24 text-xs"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="email">
            {t("team-members.identities.kindEmail")}
          </SelectItem>
          <SelectItem value="external_id">
            {t("team-members.identities.kindExternalId")}
          </SelectItem>
          <SelectItem value="phone">
            {t("team-members.identities.kindPhone")}
          </SelectItem>
          <SelectItem value="slack_id">
            {t("team-members.identities.kindSlack")}
          </SelectItem>
          <SelectItem value="github_id">
            {t("team-members.identities.kindGithub")}
          </SelectItem>
        </SelectContent>
      </Select>
      <Input
        aria-label={t("team-members.identities.valueLabel")}
        className="h-8 flex-1 text-xs"
        placeholder={t("team-members.identities.valuePlaceholder")}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={t("team-members.identities.addLabel")}
        disabled={!value.trim()}
        onClick={async () => {
          if (await onAdd(kind, value.trim())) setValue("");
        }}
      >
        <Plus className="size-3" aria-hidden="true" />
      </Button>
    </div>
  );
}
