import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../ui/upstream";
import type { ComponentStatusValue } from "../status-labels";
import {
  StatusComponentRow,
  type StatusComponentItem,
} from "./status-component-row";

export interface StatusGroupCardProps {
  title: string;
  components: StatusComponentItem[];
  allComponentIds: string[];
  canManage: boolean;
  groupControls?: {
    canMoveUp: boolean;
    canMoveDown: boolean;
    onMove: (direction: -1 | 1) => void;
    onDelete: () => void;
  };
  onStatusChange: (componentId: string, status: ComponentStatusValue) => void;
  onMoveComponent: (componentId: string, direction: -1 | 1) => void;
  onDeleteComponent: (componentId: string) => void;
}

export function StatusGroupCard({
  title,
  components,
  allComponentIds,
  canManage,
  groupControls,
  onStatusChange,
  onMoveComponent,
  onDeleteComponent,
}: StatusGroupCardProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h3 className="font-medium text-sm text-foreground">{title}</h3>
        {canManage && groupControls ? (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              disabled={!groupControls.canMoveUp}
              aria-label={t("content-admin.status.components.moveUp")}
              onClick={() => groupControls.onMove(-1)}
            >
              <ArrowUp className="size-3.5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              disabled={!groupControls.canMoveDown}
              aria-label={t("content-admin.status.components.moveDown")}
              onClick={() => groupControls.onMove(1)}
            >
              <ArrowDown className="size-3.5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label={t("content-admin.common.delete")}
              onClick={groupControls.onDelete}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        ) : null}
      </div>
      <div className="divide-y divide-border">
        {components.map((comp) => {
          const idx = allComponentIds.indexOf(comp.id);
          return (
            <StatusComponentRow
              key={comp.id}
              component={comp}
              canMoveUp={idx > 0}
              canMoveDown={idx < allComponentIds.length - 1}
              canManage={canManage}
              onStatusChange={(s) => onStatusChange(comp.id, s)}
              onMove={(d) => onMoveComponent(comp.id, d)}
              onDelete={() => onDeleteComponent(comp.id)}
            />
          );
        })}
      </div>
    </div>
  );
}
