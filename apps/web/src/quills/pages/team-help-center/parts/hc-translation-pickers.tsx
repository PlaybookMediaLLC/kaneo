import { useTranslation } from "react-i18next";
import {
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";

export interface HcTranslationPickersProps {
  articleItems: Array<{ value: string; label: string }>;
  localeItems: Array<{ value: string; label: string }>;
  activeArticleId: string;
  activeLocale: string;
  onArticleChange: (value: string) => void;
  onLocaleChange: (value: string) => void;
}

export function HcTranslationPickers({
  articleItems,
  localeItems,
  activeArticleId,
  activeLocale,
  onArticleChange,
  onLocaleChange,
}: HcTranslationPickersProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor="hc-tr-article">
          {t("content-admin.hc.translations.selectArticle")}
        </Label>
        <Select
          items={articleItems}
          value={activeArticleId}
          onValueChange={(v) => onArticleChange(v ?? "")}
        >
          <SelectTrigger id="hc-tr-article">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {articleItems.map((a) => (
              <SelectItem key={a.value} value={a.value}>
                {a.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="hc-tr-locale">
          {t("content-admin.hc.translations.selectLocale")}
        </Label>
        <Select
          items={localeItems}
          value={activeLocale}
          onValueChange={(v) => onLocaleChange(v ?? "")}
        >
          <SelectTrigger id="hc-tr-locale">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {localeItems.map((l) => (
              <SelectItem key={l.value} value={l.value}>
                {l.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
