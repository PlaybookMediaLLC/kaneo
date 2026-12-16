import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconButton } from "../../ui/inbox/icon-button";
import { PropertySelect } from "../../ui/inbox/property-select";
import {
  CONDITION_OP_KEYS,
  CONDITION_OPS,
  LIST_CONDITION_OPS,
  type ConditionOp,
} from "../settings-conversations-workflows/workflow-labels";
import type { Comparison } from "./graph-builder";
import { ConditionValue } from "./condition-value";
import { fieldOptions, fields, type RuleOptions } from "./rule-options";

export interface ConditionRowProps {
  rule: Comparison;
  options: RuleOptions;
  links: boolean;
  onChange: (next: Comparison) => void;
  onRemove?: () => void;
}
export function ConditionRow({
  rule,
  options,
  links,
  onChange,
  onRemove,
}: ConditionRowProps) {
  const { t } = useTranslation("quills");
  const available = fields(
    options.attributes,
    t,
    links || rule.field.startsWith("link."),
  );
  const current = fieldOptions(rule.field, options, t);
  const operators = CONDITION_OPS.filter(
    (op) => op === rule.op || current.ops.includes(op),
  );
  function reset(field: string, op: ConditionOp) {
    onChange(
      LIST_CONDITION_OPS.has(op) ? { field, op, values: [] } : { field, op },
    );
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <PropertySelect
        label={t("support-ops.workflows.conditions.fieldLabel")}
        value={rule.field}
        options={
          available.some((f) => f.value === rule.field)
            ? available
            : [...available, { value: rule.field, label: rule.field }]
        }
        onChange={(field) =>
          reset(field, fieldOptions(field, options, t).ops[0])
        }
      />
      <PropertySelect
        label={t("support-ops.workflows.conditions.operatorLabel")}
        value={rule.op}
        options={operators.map((value) => ({
          value,
          label: t(CONDITION_OP_KEYS[value]),
        }))}
        onChange={(value) => {
          const op = operators.find((item) => item === value);
          if (op) reset(rule.field, op);
        }}
      />
      <ConditionValue rule={rule} options={options} onChange={onChange} />
      {onRemove && (
        <IconButton
          type="button"
          label={t("automation.removeCondition")}
          onClick={onRemove}
        >
          <X />
        </IconButton>
      )}
    </div>
  );
}
