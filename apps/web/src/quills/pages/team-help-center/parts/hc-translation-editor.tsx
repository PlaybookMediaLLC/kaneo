import { Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterArticleTranslationsResponse } from "../../../api/team/list-help-center-article-translations";
import {
  Button,
  Input,
  Label,
  StatusBadge,
  Textarea,
} from "../../../ui/upstream";

export type ArticleTranslationRow =
  ListHelpCenterArticleTranslationsResponse["translations"][number];

export interface HcTranslationEditorProps {
  locale: string;
  translation: ArticleTranslationRow | null;
  busy: boolean;
  aiBusy: boolean;
  onSave: (values: {
    title: string;
    description: string | null;
    content: string;
  }) => Promise<void>;
  onStatusChange: (status: "draft" | "published") => Promise<void>;
  onDelete: () => Promise<void>;
  onAutoTranslate: () => Promise<void>;
}

function resolveTranslationBadge(translation: ArticleTranslationRow | null) {
  const isPublished = translation?.status === "published";
  return {
    isPublished,
    badgeTone: (translation
      ? isPublished
        ? "success"
        : "warning"
      : "neutral") as "success" | "warning" | "neutral",
    badgeKey: translation
      ? isPublished
        ? "content-admin.hc.status.published"
        : "content-admin.hc.status.draft"
      : "content-admin.hc.translations.untranslated",
  };
}

function useTranslationDraft(
  translation: ArticleTranslationRow | null,
  onSave: HcTranslationEditorProps["onSave"],
  onStatusChange: HcTranslationEditorProps["onStatusChange"],
) {
  const [title, setTitle] = useState(translation?.title ?? "");
  const [description, setDescription] = useState(
    translation?.description ?? "",
  );
  const [content, setContent] = useState(translation?.content ?? "");
  const badge = resolveTranslationBadge(translation);
  const handleSave = () =>
    void onSave({
      title: title.trim(),
      description: description.trim() || null,
      content,
    });
  const handleToggleStatus = () =>
    void onStatusChange(badge.isPublished ? "draft" : "published");
  return {
    title,
    setTitle,
    description,
    setDescription,
    content,
    setContent,
    ...badge,
    handleSave,
    handleToggleStatus,
  };
}

export function HcTranslationEditor({
  locale,
  translation,
  busy,
  aiBusy,
  onSave,
  onStatusChange,
  onDelete,
  onAutoTranslate,
}: HcTranslationEditorProps) {
  const { t } = useTranslation("quills");
  const draft = useTranslationDraft(translation, onSave, onStatusChange);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-medium text-sm text-foreground">{locale}</h3>
          <StatusBadge tone={draft.badgeTone}>{t(draft.badgeKey)}</StatusBadge>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          loading={aiBusy}
          disabled={aiBusy}
          onClick={() => void onAutoTranslate()}
        >
          <Sparkles className="size-3.5" aria-hidden="true" />
          {t("content-admin.hc.translations.autoTranslate")}
        </Button>
      </div>
      <div className="space-y-1">
        <Label htmlFor="hc-tr-title">
          {t("content-admin.hc.editor.titleLabel")}
        </Label>
        <Input
          id="hc-tr-title"
          value={draft.title}
          onChange={(e) => draft.setTitle(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="hc-tr-desc">
          {t("content-admin.hc.editor.descriptionLabel")}
        </Label>
        <Input
          id="hc-tr-desc"
          value={draft.description}
          onChange={(e) => draft.setDescription(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="hc-tr-content">
          {t("content-admin.hc.editor.contentLabel")}
        </Label>
        <Textarea
          id="hc-tr-content"
          rows={8}
          value={draft.content}
          onChange={(e) => draft.setContent(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        {translation ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => void onDelete()}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            {t("content-admin.common.delete")}
          </Button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          {translation ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={draft.handleToggleStatus}
            >
              {t(
                draft.isPublished
                  ? "content-admin.hc.editor.unpublish"
                  : "content-admin.hc.editor.publish",
              )}
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            loading={busy}
            disabled={busy}
            onClick={draft.handleSave}
          >
            {t("content-admin.common.save")}
          </Button>
        </div>
      </div>
    </div>
  );
}
