import { Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge, RowActionsMenu, SettingsRow } from "../../../ui/upstream";
import { MACRO_ACTION_TYPE_KEYS, MACRO_SCOPE_KEYS } from "../macro-helpers";
import type { Macro } from "../macro-types";

export interface MacroListRowProps {
  macro: Macro;
  canManage: boolean;
  onEdit: (macro: Macro) => void;
  onDelete: (macro: Macro) => void;
}

export function MacroListRow({
  macro,
  canManage,
  onEdit,
  onDelete,
}: MacroListRowProps) {
  const { t } = useTranslation("quills");
  return (
    <SettingsRow
      stack
      title={macro.name}
      badge={
        <Badge variant="secondary" size="sm">
          {t(MACRO_SCOPE_KEYS[macro.scope])}
        </Badge>
      }
      description={
        <div className="space-y-1.5">
          <p className="line-clamp-2 text-xs text-muted-foreground">
            {macro.body}
          </p>
          {macro.actions.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {macro.actions.map((action) => (
                <Badge
                  key={`${action.type}:${action.principalId ?? action.teamId ?? action.tagId ?? action.priority ?? action.preset ?? action.key ?? "action"}`}
                  variant="outline"
                  size="sm"
                >
                  {t(MACRO_ACTION_TYPE_KEYS[action.type])}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      }
    >
      {canManage ? (
        <RowActionsMenu
          label={macro.name}
          actions={[
            {
              id: "edit",
              label: t("support-ops.common.edit"),
              icon: Pencil,
              onSelect: () => onEdit(macro),
            },
            {
              id: "delete",
              label: t("support-ops.common.delete"),
              icon: Trash2,
              destructive: true,
              onSelect: () => onDelete(macro),
            },
          ]}
        />
      ) : null}
    </SettingsRow>
  );
}
