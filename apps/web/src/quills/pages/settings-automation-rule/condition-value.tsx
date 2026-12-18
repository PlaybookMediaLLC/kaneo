import { useTranslation } from "react-i18next";
import { PropertySelect } from "../../ui/inbox/property-select";
import {
  Button,
  Input,
  Menu,
  MenuCheckboxItem,
  MenuPopup,
  MenuTrigger,
} from "../../ui/upstream";
import {
  LIST_CONDITION_OPS,
  NO_VALUE_CONDITION_OPS,
} from "../settings-conversations-workflows/workflow-labels";
import type { Comparison } from "./graph-builder";
import { fieldOptions, type RuleOptions } from "./rule-options";

export interface ConditionValueProps {
  rule: Comparison;
  options: RuleOptions;
  onChange: (rule: Comparison) => void;
}

export function ConditionValue({
  rule,
  options,
  onChange,
}: ConditionValueProps) {
  const { t } = useTranslation("quills");
  const label = t("support-ops.workflows.conditions.valueLabel");
  const { choices, type = "text" } = fieldOptions(rule.field, options, t);
  const values = rule.values ?? [];
  if (NO_VALUE_CONDITION_OPS.has(rule.op)) return null;
  if (LIST_CONDITION_OPS.has(rule.op)) {
    if (choices) return renderChoices({ rule, onChange }, choices, t);
    return (
      <Input
        size="sm"
        className="min-w-36 flex-1"
        aria-label={t("support-ops.workflows.conditions.valuesLabel")}
        placeholder={t("support-ops.workflows.conditions.valuesPlaceholder")}
        value={values.join(",")}
        onChange={(event) =>
          onChange({ ...rule, values: event.target.value.split(/,\s*/) })
        }
      />
    );
  }
  const value = String(rule.value ?? "");
  if (choices)
    return (
      <PropertySelect
        label={label}
        value={value}
        options={[
          ...(!choices.some((c) => c.id === value)
            ? [
                {
                  value,
                  label: value
                    ? t("automation.unavailable")
                    : t("support-ops.common.selectPlaceholder"),
                },
              ]
            : []),
          ...choices.map((c) => ({ value: c.id, label: c.label })),
        ]}
        onChange={(next) =>
          onChange({
            ...rule,
            value: type === "checkbox" ? next === "true" : next,
          })
        }
      />
    );
  return (
    <Input
      size="sm"
      type={type}
      aria-label={label}
      className="min-w-36 flex-1"
      maxLength={500}
      placeholder={t("support-ops.workflows.conditions.valuePlaceholder")}
      value={value}
      onChange={(e) =>
        onChange({
          ...rule,
          value:
            type === "number" && e.currentTarget.value !== ""
              ? e.currentTarget.valueAsNumber
              : e.currentTarget.value,
        })
      }
    />
  );
}

function renderChoices(
  { rule, onChange }: Pick<ConditionValueProps, "rule" | "onChange">,
  choices: NonNullable<ReturnType<typeof fieldOptions>["choices"]>,
  t: (key: string) => string,
) {
  const label = t("support-ops.workflows.conditions.valueLabel");
  const values = rule.values ?? [];
  const labels = new Map(choices.map((item) => [item.id, item.label]));
  const unavailable = t("automation.unavailable");
  const missing = values
    .filter((id) => !labels.has(id))
    .map((id) => ({ id, label: unavailable }));
  const items = [...missing, ...choices];
  const summary = values.map((id) => labels.get(id) ?? unavailable).join(", ");
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={label}
            className="max-w-56"
          />
        }
      >
        <span className="truncate">
          {summary || t("support-ops.common.selectPlaceholder")}
        </span>
      </MenuTrigger>
      <MenuPopup align="start">
        {choices.length === 0 && (
          <p className="p-2 text-sm text-muted-foreground">
            {t("automation.noOptions")}
          </p>
        )}
        {items.map(({ id, label }) => (
          <MenuCheckboxItem
            key={id}
            checked={values.includes(id)}
            closeOnClick={false}
            onCheckedChange={(checked) =>
              onChange({
                ...rule,
                values: checked
                  ? [...values, id]
                  : values.filter((v) => v !== id),
              })
            }
          >
            {label}
          </MenuCheckboxItem>
        ))}
      </MenuPopup>
    </Menu>
  );
}
