import { Copy, ExternalLink, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GetHelpCenterArticleResponse } from "../../../api/team/get-help-center-article";
import type { ListHelpCenterArticleFeedbackReasonsResponse } from "../../../api/team/list-help-center-article-feedback-reasons";
import type { ListHelpCenterArticleTranslationsResponse } from "../../../api/team/list-help-center-article-translations";
import { languageName } from "../../../core/help-center-locales";
import { PanelSection } from "../../../ui/inbox/panel-section";
import { Badge, Button, copyToClipboard, toast } from "../../../ui/upstream";
import { isAiGeneratedDraft, type AiDraftMap } from "../ai-draft-tracker";

type FeedbackReason =
  ListHelpCenterArticleFeedbackReasonsResponse["reasons"][number];

const translationStatusKeys = {
  untranslated: "team-help-center.translationStatus.untranslated",
  draft: "team-help-center.translationStatus.draft",
  published: "team-help-center.translationStatus.published",
} as const;

export interface ArticleSidebarMetaProps {
  article: GetHelpCenterArticleResponse | null;
  translations: ListHelpCenterArticleTranslationsResponse | undefined;
  aiDrafts: AiDraftMap;
  feedbackReasons: readonly FeedbackReason[];
  publicUrl: string | null;
  onOpenLocale: (locale: string) => void;
}

/** Locale chips, public link actions, view/helpful metrics, and reader feedback reasons. */
export function ArticleSidebarMeta(props: ArticleSidebarMetaProps) {
  const { t, i18n } = useTranslation("quills");

  return (
    <>
      {props.article && props.translations?.statuses.length ? (
        <PanelSection title={t("team-help-center.sidebar.locales")}>
          <div className="flex flex-wrap gap-1.5">
            {props.translations.statuses.map((entry) => {
              const row = props.translations?.translations.find(
                (item) => item.locale === entry.locale,
              );
              return (
                <Button
                  key={entry.locale}
                  size="xs"
                  variant="outline"
                  onClick={() => props.onOpenLocale(entry.locale)}
                >
                  <span>{languageName(entry.locale, i18n.language)}</span>
                  <Badge variant="outline">
                    {t(translationStatusKeys[entry.status])}
                  </Badge>
                  {isAiGeneratedDraft(props.aiDrafts, entry.locale, row) ? (
                    <Sparkles aria-hidden="true" className="size-3" />
                  ) : null}
                </Button>
              );
            })}
          </div>
        </PanelSection>
      ) : null}
      {props.publicUrl ? (
        <PanelSection title={t("team-help-center.sidebar.publicLink")}>
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="xs"
              variant="outline"
              render={
                <a href={props.publicUrl} target="_blank" rel="noopener" />
              }
            >
              <ExternalLink aria-hidden="true" />
              {t("team-help-center.viewOnHelpCenter")}
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                if (!props.publicUrl) return;
                void copyToClipboard(props.publicUrl);
                toast.success(t("team-help-center.sidebar.linkCopied"));
              }}
            >
              <Copy aria-hidden="true" />
              {t("team-help-center.sidebar.copyLink")}
            </Button>
          </div>
        </PanelSection>
      ) : null}
      {props.article ? (
        <PanelSection title={t("team-help-center.sidebar.stats")}>
          <p className="text-xs text-muted-foreground">
            {t("team-help-center.sidebar.statsSummary", {
              views: props.article.viewCount,
              helpful: props.article.helpfulCount,
              notHelpful: props.article.notHelpfulCount,
            })}
          </p>
          {props.feedbackReasons.length > 0 ? (
            <ul className="grid gap-1.5 pt-1 text-xs text-muted-foreground">
              {props.feedbackReasons.slice(0, 5).map((item) => (
                <li
                  key={item.id}
                  className="rounded-md border border-border bg-card p-2"
                >
                  {item.reason}
                </li>
              ))}
            </ul>
          ) : null}
        </PanelSection>
      ) : null}
    </>
  );
}
