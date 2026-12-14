import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "../../../ui/upstream";
import type { HelpCenterCategoryItem } from "../hc-category-tree";
import {
  HcCategoryFields,
  ROOT_PARENT,
  type CategoryDraft,
} from "./hc-category-fields";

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
        <HcCategoryFields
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
