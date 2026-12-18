import { useTranslation } from "react-i18next";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import { TeamStateView } from "../../../team/team-state-view";
import { ConfirmDialog } from "../../../ui/upstream";
import type { ListedArticle } from "../help-center-search";
import {
  REDIRECT_PAGE_SIZE,
  useRedirectRulesState,
} from "../use-redirect-rules-state";
import { HelpCenterActionProblem } from "./help-center-action-problem";
import { RedirectRuleForm } from "./redirect-rule-form";
import { RedirectRulesList } from "./redirect-rules-list";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

export interface RedirectRulesPanelProps {
  workspaceId: string;
  articles: readonly ListedArticle[];
  categories: readonly Category[];
  canManage: boolean;
}

/** Redirect rules manager: list existing rules, add path -> article/category rules, and delete rules. */
export function RedirectRulesPanel({
  workspaceId,
  articles,
  categories,
  canManage,
}: RedirectRulesPanelProps) {
  const { t } = useTranslation("quills");
  const s = useRedirectRulesState(workspaceId, canManage);
  const fetchedPublished = s.publishedQuery.data?.articles ?? [];
  const sourceArticles = fetchedPublished.length ? fetchedPublished : articles;
  const publishedArticles = sourceArticles
    .filter((item) => item.status === "published")
    .map((item) => ({ id: item.id, label: item.title }));
  const publicCategories = categories
    .filter((item) => item.isPublic)
    .map((item) => ({ id: item.id, label: item.name }));
  const rules = s.list.data?.rules ?? [];
  const formKey = `${workspaceId}:${publishedArticles.length > 0 ? "a" : "0"}:${publicCategories.length > 0 ? "c" : "0"}`;

  return (
    <div className="grid gap-6 p-4">
      <div className="grid gap-1">
        <h2 className="text-base font-semibold">
          {t("team-help-center.redirects.title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("team-help-center.redirects.description")}
        </p>
      </div>
      {canManage ? (
        <div className="rounded-lg border border-border bg-card p-4">
          <RedirectRuleForm
            key={formKey}
            publishedArticles={publishedArticles}
            publicCategories={publicCategories}
            onSubmit={s.createRule}
          />
        </div>
      ) : null}
      <HelpCenterActionProblem problem={s.problem} />
      <TeamStateView
        loading={s.list.isLoading}
        problem={s.list.error}
        empty={!rules.length && s.offset === 0}
        onRetry={() => void s.list.refetch()}
      >
        <RedirectRulesList
          rules={rules}
          canManage={canManage}
          offset={s.offset}
          pageSize={REDIRECT_PAGE_SIZE}
          nextOffset={s.list.data?.nextOffset}
          onDelete={s.setDeleting}
          onLoadMore={s.setOffset}
        />
      </TeamStateView>
      <ConfirmDialog
        open={Boolean(s.deleting)}
        onOpenChange={(open) => {
          if (!open) s.setDeleting(null);
        }}
        title={t("team-help-center.redirects.deleteTitle")}
        description={t("team-help-center.redirects.deleteDescription", {
          path: s.deleting?.path ?? "",
        })}
        confirmLabel={t("team-help-center.actions.delete")}
        destructive
        pending={s.removing}
        onConfirm={() => s.confirmDelete(rules.length)}
      />
    </div>
  );
}
