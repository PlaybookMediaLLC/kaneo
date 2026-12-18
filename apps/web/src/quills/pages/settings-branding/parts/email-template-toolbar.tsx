import { useTranslation } from "react-i18next";
import { EMAIL_TEMPLATE_KEYS } from "../use-email-template-editor";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";

export interface EmailTemplateToolbarProps {
  brands: Array<{ id: string; name: string }>;
  selectedBrandId: string;
  setSelectedBrandId: (id: string) => void;
  templateKey: string;
  setTemplateKey: (key: string) => void;
  disabled?: boolean;
  busy: boolean;
  onLoad: () => void;
  onSave: () => void;
}

export function EmailTemplateToolbar({
  brands,
  selectedBrandId,
  setSelectedBrandId,
  templateKey,
  setTemplateKey,
  disabled,
  busy,
  onLoad,
  onSave,
}: EmailTemplateToolbarProps) {
  const { t } = useTranslation("quills");
  const locked = Boolean(disabled || busy);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {brands.length > 0 ? (
        <Select
          value={selectedBrandId}
          onValueChange={(v) => {
            if (v) setSelectedBrandId(v);
          }}
          disabled={locked}
        >
          <SelectTrigger
            className="w-44"
            aria-label={t(
              "settings-workspace.branding.emailTemplates.brandLabel",
            )}
          >
            <SelectValue
              placeholder={t(
                "settings-workspace.branding.emailTemplates.brandPlaceholder",
              )}
            />
          </SelectTrigger>
          <SelectContent>
            {brands.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
      <Select
        value={templateKey}
        onValueChange={(v) => {
          if (v) setTemplateKey(v);
        }}
        disabled={locked}
      >
        <SelectTrigger
          className="w-48"
          aria-label={t("settings-workspace.branding.emailTemplates.typeLabel")}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {EMAIL_TEMPLATE_KEYS.map((item) => (
            <SelectItem key={item.key} value={item.key}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selectedBrandId ? (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={locked}
            onClick={onLoad}
          >
            {t("settings-workspace.branding.emailTemplates.loadSaved")}
          </Button>
          <Button type="button" size="sm" disabled={locked} onClick={onSave}>
            {t("settings-workspace.branding.emailTemplates.saveTemplate")}
          </Button>
        </>
      ) : null}
    </div>
  );
}
