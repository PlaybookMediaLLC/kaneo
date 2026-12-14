import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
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
import type { HelpCenterCategoryItem } from "../hc-category-tree";

export interface HcCategoryDialogProps {
  open: boolean;
  editing: HelpCenterCategoryItem | null;
  categories: HelpCenterCategoryItem[];
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (values: {
    name: string;
    slug?: string;
    description: string | null;
    parentId: string | null;
    isPublic: boolean;
  }) => Promise<void>;
}

const ROOT_PARENT = "__root__";

interface CategoryDraft {
  name: string;
  slug: string;
  description: string;
  parentId: string;
  isPublic: boolean;
}

function CategoryDialogFields({
  draft,
  parentItems,
  onPatch,
}: {
  draft: CategoryDraft;
  parentItems: Array<{ value: string; label: string }>;
  onPatch: (patch: Partial<CategoryDraft>) => void;
}) {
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

export function HcCategoryDialog({
  open,
  editing,
  categories,
  busy,
  onOpenChange,
  onSave,
}: HcCategoryDialogProps) {
  const { t } = useTranslation("quills");
  const [draft, setDraft] = useState<CategoryDraft>({
    name: editing?.name ?? "",
    slug: editing?.slug ?? "",
    description: editing?.description ?? "",
    parentId: editing?.parentId ?? ROOT_PARENT,
    isPublic: editing?.isPublic ?? true,
  });
  const parentItems = [
    { value: ROOT_PARENT, label: t("content-admin.hc.categories.topLevel") },
    ...categories
      .filter((c) => c.id !== editing?.id)
      .map((cat) => ({ value: cat.id, label: cat.name })),
  ];

  const handleSave = async () => {
    const trimmed = draft.name.trim();
    if (!trimmed) return;
    await onSave({
      name: trimmed,
      slug: draft.slug.trim() || undefined,
      description: draft.description.trim() || null,
      parentId: draft.parentId === ROOT_PARENT ? null : draft.parentId,
      isPublic: draft.isPublic,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t(
              editing
                ? "content-admin.hc.categories.editTitle"
                : "content-admin.hc.categories.createTitle",
            )}
          </DialogTitle>
          <DialogDescription>
            {t("content-admin.hc.categories.dialogDescription")}
          </DialogDescription>
        </DialogHeader>
        <CategoryDialogFields
          draft={draft}
          parentItems={parentItems}
          onPatch={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
        />
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            {t("content-admin.common.cancel")}
          </Button>
          <Button
            type="button"
            disabled={!draft.name.trim() || busy}
            loading={busy}
            onClick={() => void handleSave()}
          >
            {t("content-admin.common.save")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
