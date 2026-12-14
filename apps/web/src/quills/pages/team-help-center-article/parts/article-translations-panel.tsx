import { Link } from "@tanstack/react-router";
import { Languages, Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetHelpCenterArticleResponse } from "../../../api/team/get-help-center-article";
import type { ListHelpCenterArticleTranslationsResponse } from "../../../api/team/list-help-center-article-translations";
import {
  isHelpCenterLocale,
  languageName,
} from "../../../core/help-center-locales";
import { teamHref } from "../../../team/team-href";
import { EmptyState } from "../../../ui/empty-state";
import { Badge, Button } from "../../../ui/upstream";
import { isAiGeneratedDraft, type AiDraftMap } from "../ai-draft-tracker";
import { useTranslationMutations } from "../use-translation-mutations";
import { TranslationSideBySide } from "./translation-side-by-side";

const statusKeys = {
  untranslated: "team-help-center.translationStatus.untranslated",
  draft: "team-help-center.translationStatus.draft",
  published: "team-help-center.translationStatus.published",
} as const;

export interface ArticleTranslationsPanelProps {
  workspaceId: string;
  article: GetHelpCenterArticleResponse;
  translations: ListHelpCenterArticleTranslationsResponse | undefined;
  initialLocale?: string;
  aiConfigured: boolean;
  aiDrafts: AiDraftMap;
  pendingLocales: ReadonlySet<string>;
  canUpdate: boolean;
  canDelete: boolean;
  onAiRequested: (locale: string, currentUpdatedAt: string | null) => void;
  onManualSaved: (locale: string) => void;
}

/** Translations tab showing enabled locale status chips and side-by-side editor per locale. */
export function ArticleTranslationsPanel(props: ArticleTranslationsPanelProps) {
  const { t, i18n } = useTranslation("quills");
  const statuses = props.translations?.statuses ?? [];
  const rows = props.translations?.translations ?? [];
  const [selected, setSelected] = useState(
    props.initialLocale || statuses[0]?.locale || "",
  );
  const actions = useTranslationMutations({
    workspaceId: props.workspaceId,
    articleId: props.article.id,
    onAiRequested: props.onAiRequested,
    onManualSaved: props.onManualSaved,
  });

  if (!statuses.length) {
    return (
      <div className="p-6">
        <EmptyState
          art={
            <Languages
              aria-hidden="true"
              className="size-8 text-muted-foreground"
            />
          }
          title={t("team-help-center.translations.emptyTitle")}
          description={t("team-help-center.translations.emptyBody")}
          actions={
            <Button
              size="sm"
              variant="outline"
              render={
                <Link to={teamHref(props.workspaceId, "/settings/languages")} />
              }
            >
              {t("team-help-center.translations.manageLanguages")}
            </Button>
          }
        />
      </div>
    );
  }

  const activeLocale = statuses.some((s) => s.locale === selected)
    ? selected
    : statuses[0]!.locale;
  const activeRow = rows.find((item) => item.locale === activeLocale);
  const validLocale = isHelpCenterLocale(activeLocale) ? activeLocale : null;

  return (
    <div className="grid gap-4 p-4">
      <div
        role="tablist"
        aria-label={t("team-help-center.translations.localesLabel")}
        className="flex flex-wrap gap-1.5"
      >
        {statuses.map((entry) => {
          const row = rows.find((item) => item.locale === entry.locale);
          return (
            <Button
              key={entry.locale}
              role="tab"
              size="sm"
              aria-selected={entry.locale === activeLocale}
              variant={entry.locale === activeLocale ? "default" : "outline"}
              onClick={() => {
                setSelected(entry.locale);
                actions.clearProblem();
              }}
            >
              <span>{languageName(entry.locale, i18n.language)}</span>
              <Badge
                variant="outline"
                className={
                  entry.locale === activeLocale
                    ? "border-current/25 text-current"
                    : undefined
                }
              >
                {t(statusKeys[entry.status])}
              </Badge>
              {isAiGeneratedDraft(props.aiDrafts, entry.locale, row) ? (
                <Sparkles aria-hidden="true" className="size-3" />
              ) : null}
            </Button>
          );
        })}
      </div>
      {validLocale ? (
        <TranslationSideBySide
          key={`${props.article.id}:${validLocale}:${activeRow?.updatedAt ?? "none"}`}
          source={props.article}
          locale={validLocale}
          translation={activeRow}
          aiConfigured={props.aiConfigured}
          aiGenerated={isAiGeneratedDraft(
            props.aiDrafts,
            validLocale,
            activeRow,
          )}
          aiPending={props.pendingLocales.has(validLocale)}
          canUpdate={props.canUpdate}
          canDelete={props.canDelete}
          busy={actions.busy}
          problem={actions.problem}
          onSave={(values) => actions.saveLocale(validLocale, values)}
          onSetStatus={(status) => actions.setLocaleStatus(validLocale, status)}
          onRequestAi={() =>
            actions.requestLocaleAi(validLocale, activeRow?.updatedAt ?? null)
          }
          onDelete={() => actions.deleteLocale(validLocale)}
        />
      ) : null}
    </div>
  );
}
