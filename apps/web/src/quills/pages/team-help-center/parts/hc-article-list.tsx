import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterArticlesResponse } from "../../../api/team/list-help-center-articles";
import type { PortalProblem } from "../../../core/types";
import { TeamStateView } from "../../../team/team-state-view";
import { EmptyState } from "../../../ui/empty-state";
import {
  Button,
  Input,
  ToggleGroup,
  ToggleGroupItem,
} from "../../../ui/upstream";
import { HcArticleRow } from "./hc-article-row";

export type ArticleStatusFilter = "all" | "draft" | "published";

export interface HcArticleListProps {
  articles: ListHelpCenterArticlesResponse["articles"];
  loading: boolean;
  problem: PortalProblem | null;
  search: string;
  status: ArticleStatusFilter;
  showTrash: boolean;
  canCreate: boolean;
  onRetry: () => void;
  onSearchChange: (value: string) => void;
  onStatusChange: (status: ArticleStatusFilter) => void;
  onToggleTrash: (trash: boolean) => void;
  onCreate: () => void;
  onEdit: (articleId: string) => void;
  onDelete: (articleId: string) => void;
  onRestore: (articleId: string) => void;
}

export function HcArticleList(props: HcArticleListProps) {
  const { t } = useTranslation("quills");
  const { articles, showTrash } = props;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          className="max-w-xs flex-1"
          aria-label={t("content-admin.hc.articles.searchLabel")}
          value={props.search}
          onChange={(e) => props.onSearchChange(e.target.value)}
          placeholder={t("content-admin.hc.articles.searchPlaceholder")}
        />
        <ToggleGroup
          value={[props.status]}
          onValueChange={(vals) => {
            const next = vals[0] as ArticleStatusFilter | undefined;
            if (next) props.onStatusChange(next);
          }}
        >
          <ToggleGroupItem value="all">
            {t("content-admin.hc.status.all")}
          </ToggleGroupItem>
          <ToggleGroupItem value="draft">
            {t("content-admin.hc.status.draft")}
          </ToggleGroupItem>
          <ToggleGroupItem value="published">
            {t("content-admin.hc.status.published")}
          </ToggleGroupItem>
        </ToggleGroup>
        <Button
          type="button"
          size="sm"
          variant={showTrash ? "secondary" : "outline"}
          onClick={() => props.onToggleTrash(!showTrash)}
        >
          {t(
            showTrash
              ? "content-admin.hc.articles.viewLive"
              : "content-admin.hc.articles.viewTrash",
          )}
        </Button>
        {props.canCreate && !showTrash ? (
          <Button type="button" size="sm" onClick={props.onCreate}>
            <Plus className="size-3.5" aria-hidden="true" />
            {t("content-admin.hc.articles.newArticle")}
          </Button>
        ) : null}
      </div>

      <TeamStateView
        loading={props.loading}
        problem={props.problem}
        onRetry={props.onRetry}
      >
        {articles.length === 0 ? (
          <EmptyState
            title={t("content-admin.hc.articles.empty")}
            description={t("content-admin.hc.articles.emptyHint")}
          />
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {articles.map((item) => (
              <HcArticleRow
                key={item.id}
                item={item}
                showTrash={showTrash}
                onEdit={() => props.onEdit(item.id)}
                onDelete={() => props.onDelete(item.id)}
                onRestore={() => props.onRestore(item.id)}
              />
            ))}
          </div>
        )}
      </TeamStateView>
    </div>
  );
}
