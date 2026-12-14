import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetHelpCenterArticleResponse } from "../../../api/team/get-help-center-article";
import { MarkdownContent } from "../../../ui/markdown-content";
import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetPanel,
  SheetTitle,
  StatusBadge,
  Textarea,
} from "../../../ui/upstream";
import type { HelpCenterCategoryItem } from "../hc-category-tree";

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
) {
  return {
    title: article?.title ?? "",
    slug: article?.slug ?? "",
    description: article?.description ?? "",
    categoryId:
      article?.category.id ?? defaultCategoryId ?? categories[0]?.id ?? "",
    content: article?.content ?? "",
  };
}

type ArticleDraft = ReturnType<typeof initialDraft>;

function ArticleMetaFields({
  draft,
  categoryItems,
  onFieldChange,
}: {
  draft: ArticleDraft;
  categoryItems: Array<{ value: string; label: string }>;
  onFieldChange: (key: keyof ArticleDraft, value: string) => void;
}) {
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

function ArticleContentField({
  content,
  preview,
  onTogglePreview,
  onChange,
}: {
  content: string;
  preview: boolean;
  onTogglePreview: () => void;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="hc-art-content">
          {t("content-admin.hc.editor.contentLabel")}
        </Label>
        <Button
          type="button"
          size="xs"
          variant="outline"
          onClick={onTogglePreview}
        >
          {preview ? (
            <Pencil className="size-3" aria-hidden="true" />
          ) : (
            <Eye className="size-3" aria-hidden="true" />
          )}
          {t(
            preview
              ? "content-admin.hc.editor.write"
              : "content-admin.hc.editor.preview",
          )}
        </Button>
      </div>
      {preview ? (
        <div className="min-h-64 rounded-lg border border-border bg-muted/30 p-4">
          <MarkdownContent content={content} />
        </div>
      ) : (
        <Textarea
          id="hc-art-content"
          rows={12}
          value={content}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("content-admin.hc.editor.contentPlaceholder")}
        />
      )}
    </div>
  );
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
          <ArticleMetaFields
            draft={draft}
            categoryItems={categoryItems}
            onFieldChange={setField}
          />
          <ArticleContentField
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
