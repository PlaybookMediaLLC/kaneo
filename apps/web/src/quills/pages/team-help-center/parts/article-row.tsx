import { useSortable } from "@dnd-kit/sortable";
import { ArrowDown, ArrowUp, Eye, GripVertical } from "lucide-react";
import { useTranslation } from "react-i18next";
import { relativeTime } from "../../../core/relative-time";
import { IconButton } from "../../../ui/inbox/icon-button";
import {
  Badge,
  Checkbox,
  cn,
  RowActionsMenu,
  type RowAction,
} from "../../../ui/upstream";
import type { HelpCenterDragItem } from "../category-dnd";
import type { ListedArticle } from "../help-center-search";

export interface ArticleRowProps {
  article: ListedArticle;
  href: string;
  active: boolean;
  checked: boolean;
  canEdit: boolean;
  reorderable: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onToggleSelect: (shift: boolean) => void;
  onPeek: () => void;
  onOpen: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

const statusDotClass: Record<ListedArticle["status"], string> = {
  published: "bg-primary",
  scheduled: "bg-warning",
  draft: "bg-muted-foreground/50",
};

function buildArticleRowActions(
  props: ArticleRowProps,
  t: ReturnType<typeof useTranslation<"quills">>["t"],
): RowAction[] {
  const actions: RowAction[] = [
    {
      id: "peek",
      label: t("team-help-center.articleMenu.peek"),
      icon: Eye,
      onSelect: props.onPeek,
    },
  ];
  if (props.reorderable && props.canMoveUp) {
    actions.push({
      id: "move-up",
      label: t("team-help-center.articleMenu.moveUp"),
      icon: ArrowUp,
      onSelect: props.onMoveUp,
    });
  }
  if (props.reorderable && props.canMoveDown) {
    actions.push({
      id: "move-down",
      label: t("team-help-center.articleMenu.moveDown"),
      icon: ArrowDown,
      onSelect: props.onMoveDown,
    });
  }
  return actions;
}

/** Dense Linear-style article row with status dot, category, updated time, author, and drag handle. */
export function ArticleRow(props: ArticleRowProps) {
  const { t, i18n } = useTranslation("quills");
  const { article } = props;
  const sortable = useSortable({
    id: `art:${article.id}`,
    data: {
      type: "article",
      id: article.id,
      categoryId: article.category.id,
      label: article.title,
    } satisfies HelpCenterDragItem,
    disabled: { draggable: !props.canEdit, droppable: !props.reorderable },
  });
  const actions = buildArticleRowActions(props, t);

  return (
    <div
      ref={sortable.setNodeRef}
      className={cn(
        "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
        props.active ? "bg-accent/70" : "hover:bg-accent/40",
        sortable.isDragging && "opacity-40",
      )}
    >
      {props.canEdit ? (
        <button
          type="button"
          ref={sortable.setActivatorNodeRef}
          {...sortable.attributes}
          {...sortable.listeners}
          aria-label={t("team-help-center.articleRow.drag", {
            title: article.title,
          })}
          className="cursor-grab text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing"
        >
          <GripVertical aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}

      {props.canEdit ? (
        <Checkbox
          aria-label={t("team-help-center.articleRow.select", {
            title: article.title,
          })}
          checked={props.checked}
          onClick={(event) => {
            event.stopPropagation();
            props.onToggleSelect(event.shiftKey);
          }}
        />
      ) : null}

      <span
        role="img"
        aria-label={t(`team-help-center.status.${article.status}`)}
        className={cn(
          "size-2 shrink-0 rounded-full",
          statusDotClass[article.status],
        )}
      />

      <a
        href={props.href}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
            return;
          event.preventDefault();
          props.onOpen();
        }}
        className="min-w-0 flex-1 truncate font-medium text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
      >
        {article.title}
      </a>

      <Badge variant="outline" className="hidden shrink-0 sm:inline-flex">
        {article.category.name}
      </Badge>

      <span className="hidden w-24 shrink-0 truncate text-xs text-muted-foreground md:inline">
        {article.author?.name ?? t("team-help-center.articleRow.unknownAuthor")}
      </span>

      <span className="w-20 shrink-0 text-end text-xs text-muted-foreground">
        {relativeTime(article.updatedAt, i18n.language)}
      </span>

      <IconButton
        className="size-7 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        label={t("team-help-center.articleRow.peekTitle", {
          title: article.title,
        })}
        onClick={props.onPeek}
      >
        <Eye aria-hidden="true" className="size-3.5" />
      </IconButton>

      {props.reorderable ? (
        <RowActionsMenu
          label={t("team-help-center.articleMenu.actions", {
            title: article.title,
          })}
          actions={actions}
        />
      ) : null}
    </div>
  );
}
