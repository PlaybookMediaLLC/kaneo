import { Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetHelpCenterArticleResponse } from "../../../api/team/get-help-center-article";
import type { ListHelpCenterArticleTranslationsResponse } from "../../../api/team/list-help-center-article-translations";
import { languageName } from "../../../core/help-center-locales";
import type { PortalProblem } from "../../../core/types";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Input,
  Label,
  StatusBadge,
  Textarea,
} from "../../../ui/upstream";
import { CONTENT_MAX, DESCRIPTION_MAX, TITLE_MAX } from "../article-save";
import { ArticleActionProblem } from "./article-action-problem";
import { TranslationActionBar } from "./translation-action-bar";
import { TranslationSourceCard } from "./translation-source-card";

type TranslationRow =
  ListHelpCenterArticleTranslationsResponse["translations"][number];

const statusKeys = {
  untranslated: "team-help-center.translationStatus.untranslated",
  draft: "team-help-center.translationStatus.draft",
  published: "team-help-center.translationStatus.published",
} as const;

const statusTones = {
  untranslated: "neutral",
  draft: "warning",
  published: "success",
} as const;

export interface TranslationSideBySideProps {
  source: GetHelpCenterArticleResponse;
  locale: string;
  translation: TranslationRow | undefined;
  aiConfigured: boolean;
  aiGenerated: boolean;
  aiPending: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  busy: boolean;
  problem: PortalProblem | null;
  onSave: (values: {
    title: string;
    description: string;
    content: string;
  }) => Promise<void>;
  onSetStatus: (status: "draft" | "published") => Promise<void>;
  onRequestAi: () => Promise<void>;
  onDelete: () => Promise<void>;
}

function aiButtonKey(aiPending: boolean) {
  return aiPending
    ? "team-help-center.translations.translating"
    : "team-help-center.translations.translateWithAi";
}

function initialTranslationDraft(translation: TranslationRow | undefined) {
  return {
    title: translation?.title ?? "",
    description: translation?.description ?? "",
    content: translation?.content ?? "",
  };
}

/** Side-by-side translation editor: read-only default-locale source on the left, editable locale on the right. */
export function TranslationSideBySide(props: TranslationSideBySideProps) {
  const { t, i18n } = useTranslation("quills");
  const [draft, setDraft] = useState(() =>
    initialTranslationDraft(props.translation),
  );
  const localeLabel = languageName(props.locale, i18n.language);
  const status = props.translation?.status ?? "untranslated";
  const isPublished = status === "published";
  const patch = (next: Partial<typeof draft>) =>
    setDraft((prev) => ({ ...prev, ...next }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <TranslationSourceCard source={props.source} />
      <section
        aria-label={localeLabel}
        className="grid content-start gap-3 rounded-lg border border-border bg-card p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">{localeLabel}</h3>
            <StatusBadge tone={statusTones[status]}>
              {t(statusKeys[status])}
            </StatusBadge>
          </div>
          {props.canUpdate && props.aiConfigured ? (
            <Button
              size="xs"
              variant="outline"
              loading={props.aiPending}
              disabled={props.busy || isPublished}
              onClick={() => void props.onRequestAi()}
            >
              <Sparkles aria-hidden="true" />
              {t(aiButtonKey(props.aiPending))}
            </Button>
          ) : null}
        </div>
        {props.aiGenerated ? (
          <Alert>
            <Sparkles aria-hidden="true" className="size-4" />
            <AlertTitle>
              {t("team-help-center.translations.aiBadgeTitle")}
            </AlertTitle>
            <AlertDescription>
              {t("team-help-center.translations.aiBadgeBody")}
            </AlertDescription>
          </Alert>
        ) : null}
        <ArticleActionProblem problem={props.problem} />
        <div className="grid gap-1.5">
          <Label
            htmlFor={`hc-tr-title-${props.locale}`}
            className="text-xs font-medium text-muted-foreground"
          >
            {t("team-help-center.translations.titleField")}
          </Label>
          <Input
            id={`hc-tr-title-${props.locale}`}
            dir="auto"
            maxLength={TITLE_MAX}
            readOnly={!props.canUpdate}
            value={draft.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </div>
        <div className="grid gap-1.5">
          <Label
            htmlFor={`hc-tr-desc-${props.locale}`}
            className="text-xs font-medium text-muted-foreground"
          >
            {t("team-help-center.translations.descriptionField")}
          </Label>
          <Textarea
            id={`hc-tr-desc-${props.locale}`}
            dir="auto"
            rows={2}
            maxLength={DESCRIPTION_MAX}
            readOnly={!props.canUpdate}
            value={draft.description}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </div>
        <div className="grid gap-1.5">
          <Label
            htmlFor={`hc-tr-body-${props.locale}`}
            className="text-xs font-medium text-muted-foreground"
          >
            {t("team-help-center.translations.contentField")}
          </Label>
          <Textarea
            id={`hc-tr-body-${props.locale}`}
            dir="auto"
            rows={12}
            maxLength={CONTENT_MAX}
            readOnly={!props.canUpdate}
            value={draft.content}
            onChange={(e) => patch({ content: e.target.value })}
            className="font-mono text-sm"
          />
        </div>
        <TranslationActionBar
          localeLabel={localeLabel}
          hasTranslation={Boolean(props.translation)}
          isPublished={isPublished}
          canUpdate={props.canUpdate}
          canDelete={props.canDelete}
          busy={props.busy}
          onSave={() => props.onSave(draft)}
          onTogglePublish={() =>
            props.onSetStatus(isPublished ? "draft" : "published")
          }
          onDelete={props.onDelete}
        />
      </section>
    </div>
  );
}
