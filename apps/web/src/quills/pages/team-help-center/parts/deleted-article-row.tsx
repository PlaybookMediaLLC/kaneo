import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { shortDate } from "../../../core/short-date";
import type { PortalProblem } from "../../../core/types";
import { useRestoreHelpCenterArticle } from "../../../hooks/team/use-restore-help-center-article";
import { useTeamRuntime } from "../../../team/runtime";
import { Badge, Button, Checkbox, toast } from "../../../ui/upstream";
import type { ListedArticle } from "../help-center-search";
import { HelpCenterActionProblem } from "./help-center-action-problem";

export interface DeletedArticleRowProps {
  article: ListedArticle;
  checked: boolean;
  onToggleSelect: (shift: boolean) => void;
}

/** Trash row for a soft-deleted article with Restore action and inline 409 feedback. */
export function DeletedArticleRow({
  article,
  checked,
  onToggleSelect,
}: DeletedArticleRowProps) {
  const { t, i18n } = useTranslation("quills");
  const team = useTeamRuntime();
  const restore = useRestoreHelpCenterArticle(team.viewer);
  const [problem, setProblem] = useState<PortalProblem | null>(null);

  return (
    <div className="grid gap-1 rounded-lg px-3 py-2.5 text-sm hover:bg-accent/30">
      <div className="flex items-center gap-3">
        {team.permissions.delete ? (
          <Checkbox
            aria-label={t("team-help-center.articleRow.select", {
              title: article.title,
            })}
            checked={checked}
            onClick={(event) => {
              event.stopPropagation();
              onToggleSelect(event.shiftKey);
            }}
          />
        ) : null}
        <span className="min-w-0 flex-1 truncate font-medium">
          {article.title}
        </span>
        <Badge variant="outline" className="hidden shrink-0 sm:inline-flex">
          {article.category.name}
        </Badge>
        {article.deletedAt ? (
          <span className="shrink-0 text-xs text-muted-foreground">
            {t("team-help-center.deletedOn", {
              date: shortDate(article.deletedAt, i18n.language),
            })}
          </span>
        ) : null}
        {team.permissions.delete ? (
          <Button
            size="xs"
            variant="outline"
            loading={restore.isPending}
            aria-label={t("team-help-center.restoreArticleTitle", {
              title: article.title,
            })}
            onClick={() => {
              setProblem(null);
              void restore
                .mutateAsync({
                  param: {
                    workspaceId: team.workspaceId,
                    articleId: article.id,
                  },
                })
                .then(
                  () =>
                    toast.success(
                      t("team-help-center.articleRestored", {
                        title: article.title,
                      }),
                    ),
                  (error: PortalProblem) => setProblem(error),
                );
            }}
          >
            <RotateCcw aria-hidden="true" />
            {t("team-help-center.restore")}
          </Button>
        ) : null}
      </div>
      <HelpCenterActionProblem problem={problem} />
    </div>
  );
}
