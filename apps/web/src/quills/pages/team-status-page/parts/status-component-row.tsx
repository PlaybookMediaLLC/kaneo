import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListStatusComponentsResponse } from "../../../api/team/list-status-components";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";
import {
  COMPONENT_STATUS_KEYS,
  COMPONENT_STATUSES,
  type ComponentStatusValue,
} from "../status-labels";

export type StatusComponentItem =
  ListStatusComponentsResponse["ungrouped"][number];

export interface StatusComponentRowProps {
  component: StatusComponentItem;
  canMoveUp: boolean;
  canMoveDown: boolean;
  canManage: boolean;
  onStatusChange: (status: ComponentStatusValue) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}

export function StatusComponentRow({
  component,
  canMoveUp,
  canMoveDown,
  canManage,
  onStatusChange,
  onMove,
  onDelete,
}: StatusComponentRowProps) {
  const { t } = useTranslation("quills");
  const statusItems = COMPONENT_STATUSES.map((value) => ({
    value,
    label: t(COMPONENT_STATUS_KEYS[value]),
  }));

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-sm text-foreground">
          {component.name}
        </p>
        {component.description ? (
          <p className="truncate text-xs text-muted-foreground">
            {component.description}
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-1.5">
        <Select
          items={statusItems}
          value={component.status}
          disabled={!canManage}
          onValueChange={(v) => {
            if (v) onStatusChange(v as ComponentStatusValue);
          }}
        >
          <SelectTrigger
            className="w-48"
            size="sm"
            aria-label={t(
              "content-admin.status.components.statusForComponent",
              {
                name: component.name,
              },
            )}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statusItems.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canManage ? (
          <>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              disabled={!canMoveUp}
              aria-label={t("content-admin.status.components.moveUp")}
              onClick={() => onMove(-1)}
            >
              <ArrowUp className="size-3.5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              disabled={!canMoveDown}
              aria-label={t("content-admin.status.components.moveDown")}
              onClick={() => onMove(1)}
            >
              <ArrowDown className="size-3.5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label={t("content-admin.common.delete")}
              onClick={onDelete}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}
