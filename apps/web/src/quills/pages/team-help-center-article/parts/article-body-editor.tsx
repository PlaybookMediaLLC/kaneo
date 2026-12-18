import { EditorContent } from "@tiptap/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterArticlesResponse } from "../../../api/team/list-help-center-articles";
import { helpCenterArticlePortalPath } from "../../../core/help-center-url";
import { Textarea, ToggleGroup, ToggleGroupItem } from "../../../ui/upstream";
import { CONTENT_MAX } from "../article-save";
import {
  insertArticleMentionLink,
  useMarkdownBodyEditor,
} from "../use-article-body-editor";
import { ArticleBubbleToolbar } from "./article-bubble-toolbar";
import { ArticleMentionMenu } from "./article-mention-menu";
import { ArticleSlashMenu } from "./article-slash-menu";

type ListedArticle = ListHelpCenterArticlesResponse["articles"][number];

export interface ArticleBodyEditorProps {
  workspaceId: string;
  articleId?: string;
  defaultLocale: string;
  value: string;
  readOnly: boolean;
  linkableArticles: readonly ListedArticle[];
  onChange: (markdown: string) => void;
}

/** Linear-style TipTap 3 Markdown block editor with `/` blocks, `@` article links, BubbleMenu, and URL paste-to-link. */
export function ArticleBodyEditor(props: ArticleBodyEditorProps) {
  const { t } = useTranslation("quills");
  const [mode, setMode] = useState<"rich" | "markdown">("rich");
  const { editor, trigger, clearTrigger } = useMarkdownBodyEditor({
    value: props.value,
    readOnly: props.readOnly,
    label: t("team-help-center.editor.body"),
    placeholder: t("team-help-center.editor.bodyPlaceholder"),
    onChange: props.onChange,
  });

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <ToggleGroup
          aria-label={t("team-help-center.editor.modeLabel")}
          size="sm"
          value={[mode]}
          onValueChange={(next) => {
            if (next[0] === "rich" || next[0] === "markdown") setMode(next[0]);
          }}
        >
          <ToggleGroupItem value="rich">
            {t("team-help-center.editor.richMode")}
          </ToggleGroupItem>
          <ToggleGroupItem value="markdown">
            {t("team-help-center.editor.markdownMode")}
          </ToggleGroupItem>
        </ToggleGroup>
        {!props.readOnly && mode === "rich" ? (
          <p className="text-xs text-muted-foreground">
            {t("team-help-center.editor.syntaxHint")}
          </p>
        ) : null}
      </div>
      {mode === "markdown" ? (
        <Textarea
          aria-label={t("team-help-center.editor.body")}
          placeholder={t("team-help-center.editor.bodyPlaceholder")}
          maxLength={CONTENT_MAX}
          rows={16}
          readOnly={props.readOnly}
          value={props.value}
          onChange={(event) => props.onChange(event.target.value)}
          className="w-full font-mono text-sm leading-6"
        />
      ) : (
        <div
          className="relative grid gap-2"
          onBlur={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            ) {
              clearTrigger();
            }
          }}
        >
          {editor && !props.readOnly ? (
            <ArticleBubbleToolbar editor={editor} />
          ) : null}
          <EditorContent
            editor={editor}
            aria-label={t("team-help-center.editor.body")}
            className="kaneo-comment-editor-prose min-h-72 rounded-lg border border-border bg-card p-4 text-base leading-relaxed focus-within:ring-2 focus-within:ring-ring [&_.ProseMirror]:min-h-64 [&_.ProseMirror]:outline-none"
          />
          {editor && !props.readOnly && trigger?.kind === "slash" ? (
            <ArticleSlashMenu
              query={trigger.query}
              onSelect={(command) => {
                command.run(editor, trigger.range);
                clearTrigger();
              }}
              onInsertImage={(url, alt) => {
                editor
                  .chain()
                  .focus()
                  .deleteRange(trigger.range)
                  .setImage({ src: url, alt })
                  .run();
                clearTrigger();
              }}
              onClose={clearTrigger}
            />
          ) : null}
          {editor && !props.readOnly && trigger?.kind === "mention" ? (
            <ArticleMentionMenu
              query={trigger.query}
              articles={props.linkableArticles}
              currentArticleId={props.articleId}
              onSelect={(article) => {
                insertArticleMentionLink(
                  editor,
                  trigger.range,
                  article.title,
                  helpCenterArticlePortalPath(
                    props.workspaceId,
                    props.defaultLocale,
                    article.urlId,
                    article.slug,
                  ),
                );
                clearTrigger();
              }}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}
