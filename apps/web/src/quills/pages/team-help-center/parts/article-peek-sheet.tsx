import { ExternalLink, PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { HelpCenterDomainEntry } from "../../../core/help-center-url";
import { helpCenterArticleUrl } from "../../../core/help-center-url";
import { shortDate } from "../../../core/short-date";
import { useGetHelpCenterArticle } from "../../../hooks/team/use-get-help-center-article";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { MarkdownContent } from "../../../ui/markdown-content";
import {
  Badge,
  Button,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetPanel,
  SheetTitle,
  StatusBadge,
} from "../../../ui/upstream";

export interface ArticlePeekSheetProps {
  workspaceId: string;
  articleId: string | null;
  defaultLocale: string;
  domains: readonly HelpCenterDomainEntry[];
  canUpdate: boolean;
  onClose: () => void;
  onOpenEditor: (articleId: string) => void;
  onTogglePublish: (articleId: string, published: boolean) => void;
}

const statusToneMap = {
  published: "success",
  scheduled: "warning",
  draft: "neutral",
} as const;

const statusLabelMap = {
  published: "team-help-center.status.published",
  scheduled: "team-help-center.status.scheduled",
  draft: "team-help-center.status.draft",
} as const;

/** Quick peek drawer opened with Space or the row Peek button; lazily loads article body. */
export function ArticlePeekSheet(props: ArticlePeekSheetProps) {
  const { t, i18n } = useTranslation("quills");
  const team = useTeamRuntime();
  const detail = useGetHelpCenterArticle(
    {
      param: {
        workspaceId: props.articleId ? props.workspaceId : "",
        articleId: props.articleId ?? "",
      },
    },
    team.viewer,
  );
  const article = detail.data;
  const isPublished = article?.status === "published";
  const publicUrl =
    article && isPublished
      ? helpCenterArticleUrl({
          workspaceId: props.workspaceId,
          locale: props.defaultLocale,
          urlId: article.urlId,
          slug: article.slug,
          origin: window.location.origin,
          domains: props.domains,
        })
      : null;

  return (
    <Sheet
      open={Boolean(props.articleId)}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <SheetContent side="right" className="w-full max-w-lg">
        <SheetHeader>
          <SheetTitle>
            {article?.title ?? t("team-help-center.peek.title")}
          </SheetTitle>
        </SheetHeader>
        <SheetPanel>
          <TeamStateView
            loading={detail.isLoading}
            problem={detail.error}
            onRetry={() => void detail.refetch()}
          >
            {article ? (
              <div className="grid gap-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <StatusBadge tone={statusToneMap[article.status]}>
                    {t(statusLabelMap[article.status])}
                  </StatusBadge>
                  <Badge variant="outline">{article.category.name}</Badge>
                  <span>
                    {t("team-help-center.peek.updated", {
                      date: shortDate(article.updatedAt, i18n.language),
                    })}
                  </span>
                  {article.author ? <span>{article.author.name}</span> : null}
                </div>
                {article.description ? (
                  <p className="text-sm text-muted-foreground">
                    {article.description}
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => props.onOpenEditor(article.id)}
                  >
                    <PenLine aria-hidden="true" />
                    {t("team-help-center.peek.openEditor")}
                  </Button>
                  {props.canUpdate ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        props.onTogglePublish(article.id, !isPublished)
                      }
                    >
                      {t(
                        isPublished
                          ? "team-help-center.actions.unpublish"
                          : "team-help-center.actions.publish",
                      )}
                    </Button>
                  ) : null}
                  {publicUrl ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      render={
                        <a href={publicUrl} target="_blank" rel="noopener" />
                      }
                    >
                      <ExternalLink aria-hidden="true" />
                      {t("team-help-center.viewOnHelpCenter")}
                    </Button>
                  ) : null}
                </div>
                <div className="border-t border-border pt-4">
                  <MarkdownContent
                    content={article.content.slice(0, 1200)}
                    className="text-sm"
                  />
                </div>
              </div>
            ) : null}
          </TeamStateView>
        </SheetPanel>
      </SheetContent>
    </Sheet>
  );
}
