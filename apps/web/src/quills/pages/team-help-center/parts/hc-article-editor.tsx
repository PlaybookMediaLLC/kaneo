import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetHelpCenterArticleResponse } from "../../../api/team/get-help-center-article";
import {
  Button,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetPanel,
  SheetTitle,
  StatusBadge,
} from "../../../ui/upstream";
import type { HelpCenterCategoryItem } from "../hc-category-tree";
import { HcArticleContentField } from "./hc-article-content-field";
import {
  HcArticleMetaFields,
  type ArticleDraft,
} from "./hc-article-meta-fields";

export interface ArticleEditorPayload {
  title: string;
  slug?: string;
  description: string | null;
  categoryId?: string;
  content: string;
  published?: boolean;
}

export interface HcArticleEditorProps {
  open: boolean;
  article: GetHelpCenterArticleResponse | null;
  categories: HelpCenterCategoryItem[];
  defaultCategoryId: string | null;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (payload: ArticleEditorPayload) => Promise<void>;
}

function initialDraft(
  article: GetHelpCenterArticleResponse | null,
  defaultCategoryId: string | null,
  categories: HelpCenterCategoryItem[],
): ArticleDraft {
  return {
    title: article?.title ?? "",
    slug: article?.slug ?? "",
    description: article?.description ?? "",
    categoryId:
      article?.category.id ?? defaultCategoryId ?? categories[0]?.id ?? "",
    content: article?.content ?? "",
  };
}

export function HcArticleEditor({
  open,
  article,
  categories,
  defaultCategoryId,
  busy,
  onOpenChange,
  onSave,
}: HcArticleEditorProps) {
  const { t } = useTranslation("quills");
  const [draft, setDraft] = useState(() =>
    initialDraft(article, defaultCategoryId, categories),
  );
  const [preview, setPreview] = useState(false);

  const categoryItems = categories.map((cat) => ({
    value: cat.id,
    label: cat.name,
  }));
  const isPublished = article?.status === "published";
  const canSubmit = Boolean(
    draft.title.trim() && draft.content.trim() && !busy,
  );
  const setField = (key: keyof ArticleDraft, value: string) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const submit = (published?: boolean) => {
    if (!canSubmit) return;
    void onSave({
      title: draft.title.trim(),
      slug: draft.slug.trim() || undefined,
      description: draft.description.trim() || null,
      categoryId: draft.categoryId || undefined,
      content: draft.content.trim(),
      published,
    });
  };

  const titleKey = article
    ? "content-admin.hc.editor.editTitle"
    : "content-admin.hc.editor.createTitle";
  const publishKey = isPublished
    ? "content-admin.hc.editor.unpublish"
    : "content-admin.hc.editor.publish";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-2xl">
        <SheetHeader>
          <div className="flex items-center gap-2">
            <SheetTitle>{t(titleKey)}</SheetTitle>
            {article ? (
              <StatusBadge tone={isPublished ? "success" : "neutral"}>
                {t(
                  isPublished
                    ? "content-admin.hc.status.published"
                    : "content-admin.hc.status.draft",
                )}
              </StatusBadge>
            ) : null}
          </div>
        </SheetHeader>
        <SheetPanel className="flex flex-col gap-4">
          <HcArticleMetaFields
            draft={draft}
            categoryItems={categoryItems}
            onFieldChange={setField}
          />
          <HcArticleContentField
            content={draft.content}
            preview={preview}
            onTogglePreview={() => setPreview((v) => !v)}
            onChange={(value) => setField("content", value)}
          />
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              {t("content-admin.common.cancel")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!canSubmit}
              loading={busy}
              onClick={() => submit(undefined)}
            >
              {t("content-admin.hc.editor.saveDraft")}
            </Button>
            <Button
              type="button"
              variant={isPublished ? "secondary" : "default"}
              disabled={!canSubmit}
              onClick={() => submit(!isPublished)}
            >
              {t(publishKey)}
            </Button>
          </div>
        </SheetPanel>
      </SheetContent>
    </Sheet>
  );
}
