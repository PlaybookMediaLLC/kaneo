import {
  CheckCircle2,
  FolderInput,
  RotateCcw,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import { FloatingActionBar } from "../../../ui/inbox/floating-action-bar";
import type { InboxAction } from "../../../ui/inbox/inbox-types";
import {
  Button,
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "../../../ui/upstream";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

export interface BulkArticleBarProps {
  count: number;
  isTrash: boolean;
  busy: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  categories: readonly Category[];
  onPublish: () => void;
  onUnpublish: () => void;
  onMove: (categoryId: string) => void;
  onDelete: () => void;
  onRestore: () => void;
  onClear: () => void;
}

/** Bottom floating bulk action bar for multi-selected Help Center articles. */
export function BulkArticleBar(props: BulkArticleBarProps) {
  const { t } = useTranslation("quills");
  if (props.count === 0) return null;

  const actions: InboxAction[] = props.isTrash
    ? props.canDelete
      ? [
          {
            id: "restore",
            label: t("team-help-center.restore"),
            icon: RotateCcw,
            disabled: props.busy,
            onSelect: props.onRestore,
          },
        ]
      : []
    : [
        ...(props.canUpdate
          ? [
              {
                id: "publish",
                label: t("team-help-center.actions.publish"),
                icon: CheckCircle2,
                disabled: props.busy,
                onSelect: props.onPublish,
              },
              {
                id: "unpublish",
                label: t("team-help-center.actions.unpublish"),
                icon: XCircle,
                disabled: props.busy,
                onSelect: props.onUnpublish,
              },
            ]
          : []),
        ...(props.canDelete
          ? [
              {
                id: "delete",
                label: t("team-help-center.actions.delete"),
                icon: Trash2,
                disabled: props.busy,
                onSelect: props.onDelete,
              },
            ]
          : []),
      ];

  return (
    <FloatingActionBar
      label={t("team-help-center.bulk.label")}
      status={
        <span className="px-2 text-xs font-medium text-muted-foreground">
          {t("team-help-center.bulk.selected", { count: props.count })}
        </span>
      }
      actions={actions}
    >
      {!props.isTrash && props.canUpdate && props.categories.length > 0 ? (
        <Menu>
          <MenuTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full"
                disabled={props.busy}
              />
            }
          >
            <FolderInput aria-hidden="true" />
            {t("team-help-center.bulk.move")}
          </MenuTrigger>
          <MenuPopup align="center">
            {props.categories.map((category) => (
              <MenuItem
                key={category.id}
                onClick={() => props.onMove(category.id)}
              >
                {category.name}
              </MenuItem>
            ))}
          </MenuPopup>
        </Menu>
      ) : null}
      <Button
        variant="ghost"
        size="sm"
        className="rounded-full"
        aria-label={t("team-help-center.bulk.clear")}
        onClick={props.onClear}
      >
        <X aria-hidden="true" />
      </Button>
    </FloatingActionBar>
  );
}
