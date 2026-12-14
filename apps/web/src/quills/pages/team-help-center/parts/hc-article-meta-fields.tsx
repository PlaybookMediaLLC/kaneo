import { useTranslation } from "react-i18next";
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";

export interface ArticleDraft {
  title: string;
  slug: string;
  description: string;
  categoryId: string;
  content: string;
}

export interface HcArticleMetaFieldsProps {
  draft: ArticleDraft;
  categoryItems: Array<{ value: string; label: string }>;
  onFieldChange: (key: keyof ArticleDraft, value: string) => void;
}

export function HcArticleMetaFields({
  draft,
  categoryItems,
  onFieldChange,
}: HcArticleMetaFieldsProps) {
  const { t } = useTranslation("quills");
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="hc-art-title">
            {t("content-admin.hc.editor.titleLabel")}
          </Label>
          <Input
            id="hc-art-title"
            value={draft.title}
            onChange={(e) => onFieldChange("title", e.target.value)}
            placeholder={t("content-admin.hc.editor.titlePlaceholder")}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hc-art-slug">
            {t("content-admin.hc.editor.slugLabel")}
          </Label>
          <Input
            id="hc-art-slug"
            value={draft.slug}
            onChange={(e) => onFieldChange("slug", e.target.value)}
            placeholder={t("content-admin.hc.editor.slugPlaceholder")}
          />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="hc-art-category">
            {t("content-admin.hc.editor.categoryLabel")}
          </Label>
          <Select
            items={categoryItems}
            value={draft.categoryId}
            onValueChange={(val) => onFieldChange("categoryId", val ?? "")}
          >
            <SelectTrigger id="hc-art-category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categoryItems.map((cat) => (
                <SelectItem key={cat.value} value={cat.value}>
                  {cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="hc-art-desc">
            {t("content-admin.hc.editor.descriptionLabel")}
          </Label>
          <Input
            id="hc-art-desc"
            value={draft.description}
            onChange={(e) => onFieldChange("description", e.target.value)}
            placeholder={t("content-admin.hc.editor.descriptionPlaceholder")}
          />
        </div>
      </div>
    </>
  );
}
