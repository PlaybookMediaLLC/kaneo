import { Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconButton } from "../../ui/inbox/icon-button";
import { PropertySelect } from "../../ui/inbox/property-select";
import { Button } from "../../ui/upstream";
import { ConditionRow } from "./condition-row";
import type { Comparison, Condition, ConditionGroup } from "./graph-builder";
import { defaultComparison, type RuleOptions } from "./rule-options";

export interface ConditionEditorProps {
  condition: Condition;
  options: RuleOptions;
  links: boolean;
  onChange: (next: Condition) => void;
  nested?: boolean;
  onRemove?: () => void;
}

const modes = ["all", "any"] as const;
type Child = NonNullable<ConditionGroup["all"]>[number];

function childCondition(next: Condition): Child {
  if ("field" in next) return next;
  const inner: Exclude<Child, Comparison> = {};
  for (const mode of modes) {
    const rows = next[mode];
    if (!rows) continue;
    if (!rows.every((row) => "field" in row))
      throw new Error("Condition nesting exceeds two levels");
    inner[mode] = rows;
  }
  return inner;
}

/** Existing rules can require both an ALL group and an ANY group. Keep both
 * sections editable; changing one must never replace its sibling. */
export function ConditionEditor({
  condition,
  options,
  links,
  onChange,
  nested,
  onRemove,
}: ConditionEditorProps) {
  const { t } = useTranslation("quills");
  const group: ConditionGroup =
    "field" in condition ? { all: [condition] } : condition;
  const active = modes.filter((mode) => group[mode]?.length);
  if (!active.length) active.push("all");
  const modeOptions = [
    { value: "all", label: t("automation.all") },
    { value: "any", label: t("automation.any") },
  ];
  const update = (mode: "all" | "any", rows: Child[]) =>
    onChange({ ...group, [mode]: rows });

  function renderRows(mode: (typeof modes)[number]) {
    const rows = group[mode] ?? [];
    const remove = (index: number) =>
      update(
        mode,
        rows.filter((_, i) => i !== index),
      );
    const replace = (index: number, next: Child) =>
      update(
        mode,
        rows.map((row, i) => (i === index ? next : row)),
      );
    return rows.map((row, index) => {
      const key = ("field" in row ? row.field : "group") + "-" + index;
      const canRemove = rows.length > 1 || active.length > 1;
      const props = {
        options,
        links,
        onRemove: canRemove ? () => remove(index) : undefined,
      };
      return "field" in row ? (
        <ConditionRow
          key={key}
          {...props}
          rule={row}
          onChange={(next) => replace(index, next)}
        />
      ) : (
        <ConditionEditor
          key={key}
          {...props}
          nested
          condition={row}
          onChange={(next) => replace(index, childCondition(next))}
        />
      );
    });
  }
  function renderGroup(mode: (typeof modes)[number]) {
    const rows = group[mode] ?? [];
    return (
      <div key={mode} className="space-y-2">
        <div className="flex items-center gap-2 text-sm">
          <PropertySelect
            label={t("support-ops.workflows.conditions.modeLabel")}
            value={mode}
            options={modeOptions}
            disabled={active.length > 1}
            onChange={(value) =>
              onChange(value === "all" ? { all: rows } : { any: rows })
            }
          />
          {onRemove && mode === active[0] && (
            <IconButton
              type="button"
              className="ms-auto"
              label={t("automation.removeGroup")}
              onClick={onRemove}
            >
              <X />
            </IconButton>
          )}
        </div>
        {renderRows(mode)}
        <div className="flex flex-wrap gap-1">
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={rows.length >= 10}
            onClick={() => update(mode, [...rows, defaultComparison()])}
          >
            <Plus />
            {t("automation.condition")}
          </Button>
          {!nested && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              disabled={rows.length >= 10}
              onClick={() =>
                update(mode, [...rows, { any: [defaultComparison()] }])
              }
            >
              <Plus />
              {t("automation.group")}
            </Button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className={nested ? "space-y-2 border-s-2 ps-3" : "space-y-3"}>
      {active.map(renderGroup)}
    </div>
  );
}
