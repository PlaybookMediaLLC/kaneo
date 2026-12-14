import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../../core/types";
import { EmptyState } from "../../../ui/empty-state";
import { GroupedList } from "../../../ui/inbox/grouped-list";
import { Button } from "../../../ui/upstream";
import type { ArticleGroup } from "../help-center-search";
import { ArticleRow } from "./article-row";
import { DeletedArticleRow } from "./deleted-article-row";
import { HelpCenterActionProblem } from "./help-center-action-problem";

export interface ArticleListPanelProps {
  groups: readonly ArticleGroup[];
  isTrash: boolean;
  activeId: string | null;
  selectedIds: ReadonlySet<string>;
  canCreate: boolean;
  canUpdate: boolean;
  reorderable: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  actionProblem: PortalProblem | null;
  articleHref: (id: string) => string;
  onToggleSelect: (id: string, shift: boolean) => void;
  onPeek: (id: string) => void;
  onOpen: (id: string) => void;
  onReorderArticle: (id: string, delta: -1 | 1) => void;
  onCreateArticle: () => void;
  onLoadMore: () => void;
}

/** Main scrollable list pane showing grouped or flat Help Center articles (or Trash items). */
export function ArticleListPanel(props: ArticleListPanelProps) {
  const { t } = useTranslation("quills");
  const flatIds = props.groups.flatMap((group) =>
    group.items.map((item) => item.id),
  );

  if (!flatIds.length) {
    return (
      <div className="p-4">
        <HelpCenterActionProblem problem={props.actionProblem} />
        <EmptyState
          title={t(
            props.isTrash
              ? "team-help-center.empty.trashTitle"
              : "team-help-center.empty.articlesTitle",
          )}
          description={t(
            props.isTrash
              ? "team-help-center.empty.trashBody"
              : "team-help-center.empty.articlesBody",
          )}
          actions={
            !props.isTrash && props.canCreate ? (
              <Button size="sm" onClick={props.onCreateArticle}>
                <Plus aria-hidden="true" />
                {t("team-help-center.newArticle")}
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="grid gap-2 p-2 pb-20">
      <HelpCenterActionProblem problem={props.actionProblem} />
      <SortableContext
        items={flatIds.map((id) => `art:${id}`)}
        strategy={verticalListSortingStrategy}
      >
        <GroupedList
          label={t("team-help-center.articlesListLabel")}
          groups={props.groups}
          getKey={(article) => article.id}
          renderItem={(article) => {
            if (props.isTrash) {
              return (
                <DeletedArticleRow
                  article={article}
                  checked={props.selectedIds.has(article.id)}
                  onToggleSelect={(shift) =>
                    props.onToggleSelect(article.id, shift)
                  }
                />
              );
            }
            const index = flatIds.indexOf(article.id);
            return (
              <ArticleRow
                article={article}
                href={props.articleHref(article.id)}
                active={props.activeId === article.id}
                checked={props.selectedIds.has(article.id)}
                canEdit={props.canUpdate}
                reorderable={props.reorderable}
                canMoveUp={index > 0}
                canMoveDown={index >= 0 && index < flatIds.length - 1}
                onToggleSelect={(shift) =>
                  props.onToggleSelect(article.id, shift)
                }
                onPeek={() => props.onPeek(article.id)}
                onOpen={() => props.onOpen(article.id)}
                onMoveUp={() => props.onReorderArticle(article.id, -1)}
                onMoveDown={() => props.onReorderArticle(article.id, 1)}
              />
            );
          }}
        />
      </SortableContext>
      {props.hasNextPage ? (
        <Button
          variant="ghost"
          className="w-full text-muted-foreground"
          loading={props.isFetchingNextPage}
          onClick={props.onLoadMore}
        >
          {t("team-help-center.loadMore")}
        </Button>
      ) : null}
    </div>
  );
}
