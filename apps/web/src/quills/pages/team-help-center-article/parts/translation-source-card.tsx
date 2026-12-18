import { useTranslation } from "react-i18next";
import type { GetHelpCenterArticleResponse } from "../../../api/team/get-help-center-article";
import { MarkdownContent } from "../../../ui/markdown-content";

export interface TranslationSourceCardProps {
  source: GetHelpCenterArticleResponse;
}

/** Read-only default-locale reference pane displayed beside the translation editor. */
export function TranslationSourceCard({ source }: TranslationSourceCardProps) {
  const { t } = useTranslation("quills");
  return (
    <section
      aria-label={t("team-help-center.translations.sourceHeading")}
      className="grid content-start gap-3 rounded-lg border border-border bg-muted/20 p-4"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {t("team-help-center.translations.sourceHeading")}
      </p>
      <h3 className="text-lg font-semibold">{source.title}</h3>
      {source.description ? (
        <p className="text-sm text-muted-foreground">{source.description}</p>
      ) : null}
      <div className="border-t border-border pt-3">
        <MarkdownContent content={source.content} className="text-sm" />
      </div>
    </section>
  );
}
