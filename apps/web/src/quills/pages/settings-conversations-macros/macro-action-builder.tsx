import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../ui/upstream";
import { createDraftAction, type MacroActionDraft } from "./macro-helpers";
import { MacroActionRow, type MacroActionOptions } from "./macro-action-row";

export interface MacroActionBuilderProps {
  actions: readonly MacroActionDraft[];
  options: MacroActionOptions;
  onChange: (next: MacroActionDraft[]) => void;
}

const MAX_ACTIONS = 20;

export function MacroActionBuilder({
  actions,
  options,
  onChange,
}: MacroActionBuilderProps) {
  const { t } = useTranslation("quills");

  const catalog = options.catalog;
  const maxActions = catalog?.maxActions ?? MAX_ACTIONS;
  const first = catalog ? catalog.actionTypes[0] : "add_tag";
  const addAction = () => {
    if (!first || actions.length >= maxActions) return;
    onChange([...actions, createDraftAction(first)]);
  };

  const updateAction = (index: number, nextAction: MacroActionDraft) => {
    onChange(actions.map((item, idx) => (idx === index ? nextAction : item)));
  };

  const removeAction = (index: number) => {
    onChange(actions.filter((_item, idx) => idx !== index));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">
            {t("support-ops.macros.actionsTitle")}
          </p>
          <p className="text-xs text-muted-foreground">
            {catalog
              ? t("support-ops.followUps.order", { count: maxActions })
              : t("support-ops.macros.actionsDescription")}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!first || actions.length >= maxActions}
          onClick={addAction}
        >
          <Plus className="size-3.5" />
          {t("support-ops.macros.addAction")}
        </Button>
      </div>
      {actions.length === 0 ? (
        <p className="rounded-lg border border-dashed px-3 py-2.5 text-xs text-muted-foreground">
          {catalog
            ? t("support-ops.followUps.empty")
            : t("support-ops.macros.noActions")}
        </p>
      ) : (
        <div className="space-y-2">
          {actions.map((action, index) => (
            <MacroActionRow
              key={action.id}
              action={action}
              options={options}
              onChange={(next) => updateAction(index, next)}
              onRemove={() => removeAction(index)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
