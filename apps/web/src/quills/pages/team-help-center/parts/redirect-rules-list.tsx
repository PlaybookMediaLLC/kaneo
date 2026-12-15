import { ArrowRight, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterRedirectRulesResponse } from "../../../api/team/list-help-center-redirect-rules";
import { shortDate } from "../../../core/short-date";
import { Badge, Button } from "../../../ui/upstream";

type Rule = ListHelpCenterRedirectRulesResponse["rules"][number];

export interface RedirectRulesListProps {
  rules: readonly Rule[];
  canManage: boolean;
  offset?: number;
  pageSize?: number;
  nextOffset: number | null | undefined;
  onDelete: (rule: Rule) => void;
  onLoadMore: (offset: number) => void;
}

/** List of Help Center redirect rules with optional delete trigger and Previous/Next pagination. */
export function RedirectRulesList({
  rules,
  canManage,
  offset = 0,
  pageSize = 50,
  nextOffset,
  onDelete,
  onLoadMore,
}: RedirectRulesListProps) {
  const { t, i18n } = useTranslation("quills");
  const hasPrev = offset > 0;
  const hasNext = nextOffset !== null && nextOffset !== undefined;

  return (
    <>
      <ul
        aria-label={t("team-help-center.redirects.listLabel")}
        className="divide-y divide-border rounded-lg border border-border bg-card"
      >
        {rules.map((rule) => (
          <li
            key={rule.id}
            className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"
          >
            <code dir="ltr" className="rounded bg-muted px-1.5 py-0.5 text-xs">
              {rule.path}
            </code>
            <ArrowRight
              aria-hidden="true"
              className="size-3.5 text-muted-foreground"
            />
            <Badge variant="outline">
              {t(
                rule.targetType === "article"
                  ? "team-help-center.redirects.article"
                  : "team-help-center.redirects.category",
              )}
            </Badge>
            <span className="min-w-0 flex-1 truncate font-medium">
              {rule.targetLabel ??
                t("team-help-center.redirects.missingTarget")}
            </span>
            <span className="text-xs text-muted-foreground">
              {shortDate(rule.createdAt, i18n.language)}
            </span>
            {canManage ? (
              <Button
                size="xs"
                variant="ghost"
                aria-label={t("team-help-center.redirects.deletePath", {
                  path: rule.path,
                })}
                onClick={() => onDelete(rule)}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {hasPrev || hasNext ? (
        <div className="flex items-center gap-2">
          {hasPrev ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onLoadMore(Math.max(0, offset - pageSize))}
            >
              {t("team-help-center.redirects.previousPage")}
            </Button>
          ) : null}
          {hasNext ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onLoadMore(nextOffset)}
            >
              {t("team-help-center.redirects.nextPage")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
