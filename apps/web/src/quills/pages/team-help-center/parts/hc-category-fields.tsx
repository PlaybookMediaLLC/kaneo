import { useTranslation } from "react-i18next";
import {
  DialogPanel,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
} from "../../../ui/upstream";

export const ROOT_PARENT = "__root__";

export interface CategoryDraft {
  name: string;
  slug: string;
  description: string;
  parentId: string;
  isPublic: boolean;
}

export interface HcCategoryFieldsProps {
  draft: CategoryDraft;
  parentItems: Array<{ value: string; label: string }>;
  onPatch: (patch: Partial<CategoryDraft>) => void;
}

export function HcCategoryFields({
  draft,
  parentItems,
  onPatch,
}: HcCategoryFieldsProps) {
  const { t } = useTranslation("quills");
  return (
    <DialogPanel className="flex flex-col gap-3">
      <div className="space-y-1">
        <Label htmlFor="hc-cat-name">
          {t("content-admin.hc.categories.nameLabel")}
        </Label>
        <Input
          id="hc-cat-name"
          value={draft.name}
          onChange={(e) => onPatch({ name: e.target.value })}
          placeholder={t("content-admin.hc.categories.namePlaceholder")}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="hc-cat-slug">
          {t("content-admin.hc.categories.slugLabel")}
        </Label>
        <Input
          id="hc-cat-slug"
          value={draft.slug}
          onChange={(e) => onPatch({ slug: e.target.value })}
          placeholder={t("content-admin.hc.categories.slugPlaceholder")}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="hc-cat-parent">
          {t("content-admin.hc.categories.parentLabel")}
        </Label>
        <Select
          items={parentItems}
          value={draft.parentId}
          onValueChange={(v) => onPatch({ parentId: v ?? ROOT_PARENT })}
        >
          <SelectTrigger id="hc-cat-parent">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {parentItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="hc-cat-desc">
          {t("content-admin.hc.categories.descriptionLabel")}
        </Label>
        <Textarea
          id="hc-cat-desc"
          rows={2}
          value={draft.description}
          onChange={(e) => onPatch({ description: e.target.value })}
          placeholder={t("content-admin.hc.categories.descriptionPlaceholder")}
        />
      </div>
      <div className="flex items-center justify-between pt-1">
        <Label htmlFor="hc-cat-public">
          {t("content-admin.hc.categories.publicLabel")}
        </Label>
        <Switch
          id="hc-cat-public"
          checked={draft.isPublic}
          onCheckedChange={(isPublic) => onPatch({ isPublic })}
        />
      </div>
    </DialogPanel>
  );
}
