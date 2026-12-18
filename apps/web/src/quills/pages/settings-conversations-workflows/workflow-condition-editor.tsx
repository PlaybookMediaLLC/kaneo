import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PortalSelectContent } from "../../ui/portal-select-content";
import {
  Button,
  Input,
  Label,
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/upstream";
import {
  CONDITION_OP_KEYS,
  CONDITION_OPS,
  CUSTOM_ATTR_PREFIX,
  LIST_CONDITION_OPS,
  NO_VALUE_CONDITION_OPS,
  STANDARD_CONDITION_FIELD_KEYS,
  STANDARD_CONDITION_FIELDS,
  type ConditionOp,
} from "./workflow-labels";
import {
  createDefaultLeaf,
  type EditableCondition,
  type EditableLeafCondition,
} from "./workflow-types";

const CUSTOM_ATTR_SENTINEL = "__custom_attr__";

export interface WorkflowConditionEditorProps {
  condition: EditableCondition;
  onChange: (next: EditableCondition) => void;
}

function RuleValueInputs({
  rule,
  isCustomAttr,
  customKey,
  onChange,
}: {
  rule: EditableLeafCondition;
  isCustomAttr: boolean;
  customKey: string;
  onChange: (next: EditableLeafCondition) => void;
}) {
  const { t } = useTranslation("quills");
  const isListOp = LIST_CONDITION_OPS.has(rule.op);
  const isNoValueOp = NO_VALUE_CONDITION_OPS.has(rule.op);

  return (
    <>
      {isCustomAttr ? (
        <Input
          size="sm"
          aria-label={t("support-ops.workflows.conditions.customAttrKey")}
          placeholder={t(
            "support-ops.workflows.conditions.customAttrPlaceholder",
          )}
          value={customKey}
          onChange={(e) =>
            onChange({
              ...rule,
              field: `${CUSTOM_ATTR_PREFIX}${e.target.value}`,
            })
          }
        />
      ) : null}
      {!isNoValueOp && isListOp ? (
        <Input
          size="sm"
          aria-label={t("support-ops.workflows.conditions.valuesLabel")}
          placeholder={t("support-ops.workflows.conditions.valuesPlaceholder")}
          value={(rule.values ?? []).join(", ")}
          onChange={(e) =>
            onChange({
              ...rule,
              values: e.target.value.split(",").map((s) => s.trim()),
            })
          }
        />
      ) : null}
      {!isNoValueOp && !isListOp ? (
        <Input
          size="sm"
          aria-label={t("support-ops.workflows.conditions.valueLabel")}
          placeholder={t("support-ops.workflows.conditions.valuePlaceholder")}
          value={rule.value ?? ""}
          onChange={(e) => onChange({ ...rule, value: e.target.value })}
        />
      ) : null}
    </>
  );
}

function ConditionSelect({
  label,
  value,
  items,
  className,
  onChange,
}: {
  label: string;
  value: string;
  items: readonly { value: string; label: string }[];
  className?: string;
  onChange: (next: string) => void;
}) {
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
    >
      <SelectTrigger size="sm" aria-label={label} className={className}>
        <SelectValue>
          {(current: string | null) =>
            items.find((item) => item.value === current)?.label ?? ""
          }
        </SelectValue>
      </SelectTrigger>
      <PortalSelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </PortalSelectContent>
    </Select>
  );
}

function LeafRuleRow({
  rule,
  removable,
  onChange,
  onRemove,
}: {
  rule: EditableLeafCondition;
  removable: boolean;
  onChange: (next: EditableLeafCondition) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation("quills");
  const isCustomAttr = rule.field.startsWith(CUSTOM_ATTR_PREFIX);
  const selectedField = isCustomAttr ? CUSTOM_ATTR_SENTINEL : rule.field;
  const customKey = isCustomAttr
    ? rule.field.slice(CUSTOM_ATTR_PREFIX.length)
    : "";
  const fieldItems = [
    ...STANDARD_CONDITION_FIELDS.map((field) => ({
      value: field,
      label: t(STANDARD_CONDITION_FIELD_KEYS[field]),
    })),
    {
      value: CUSTOM_ATTR_SENTINEL,
      label: t("support-ops.workflows.conditions.fields.__custom_attr__"),
    },
  ];
  const opItems = CONDITION_OPS.map((op) => ({
    value: op,
    label: t(CONDITION_OP_KEYS[op]),
  }));

  return (
    <div className="space-y-2 rounded-md border bg-background p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <ConditionSelect
          label={t("support-ops.workflows.conditions.fieldLabel")}
          value={selectedField}
          items={fieldItems}
          className="min-w-44 flex-1"
          onChange={(next) =>
            onChange({
              ...rule,
              field:
                next === CUSTOM_ATTR_SENTINEL
                  ? `${CUSTOM_ATTR_PREFIX}${customKey || "key"}`
                  : next,
            })
          }
        />
        <ConditionSelect
          label={t("support-ops.workflows.conditions.operatorLabel")}
          value={rule.op}
          items={opItems}
          className="min-w-36"
          onChange={(next) => {
            const op = next as ConditionOp;
            onChange({
              ...rule,
              op,
              ...(LIST_CONDITION_OPS.has(op)
                ? { values: rule.values ?? [], value: undefined }
                : { value: rule.value ?? "", values: undefined }),
            });
          }}
        />
        {removable ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("support-ops.common.remove")}
            onClick={onRemove}
          >
            <Trash2 className="size-3.5" />
          </Button>
        ) : null}
      </div>
      <RuleValueInputs
        rule={rule}
        isCustomAttr={isCustomAttr}
        customKey={customKey}
        onChange={onChange}
      />
    </div>
  );
}

export function WorkflowConditionEditor({
  condition,
  onChange,
}: WorkflowConditionEditorProps) {
  const { t } = useTranslation("quills");
  const modeItems = [
    {
      value: "single",
      label: t("support-ops.workflows.conditions.modeSingle"),
    },
    { value: "all", label: t("support-ops.workflows.conditions.modeAll") },
    { value: "any", label: t("support-ops.workflows.conditions.modeAny") },
  ];

  const handleModeChange = (mode: EditableCondition["mode"]) => {
    const nextRules =
      mode === "single"
        ? [condition.rules[0] ?? createDefaultLeaf()]
        : condition.rules.length
          ? condition.rules
          : [createDefaultLeaf()];
    onChange({ mode, rules: nextRules });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs">
          {t("support-ops.workflows.conditions.modeLabel")}
        </Label>
        <Select
          items={modeItems}
          value={condition.mode}
          onValueChange={(next) => {
            if (next) handleModeChange(next as EditableCondition["mode"]);
          }}
        >
          <SelectTrigger
            size="sm"
            aria-label={t("support-ops.workflows.conditions.modeLabel")}
            className="w-40"
          >
            <SelectValue>
              {(current: string | null) =>
                modeItems.find((item) => item.value === current)?.label ?? ""
              }
            </SelectValue>
          </SelectTrigger>
          <PortalSelectContent>
            <SelectGroup>
              {modeItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </PortalSelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        {condition.rules.map((rule) => (
          <LeafRuleRow
            key={rule.id}
            rule={rule}
            removable={
              condition.mode !== "single" && condition.rules.length > 1
            }
            onChange={(nextRule) =>
              onChange({
                ...condition,
                rules: condition.rules.map((r) =>
                  r.id === rule.id ? nextRule : r,
                ),
              })
            }
            onRemove={() =>
              onChange({
                ...condition,
                rules: condition.rules.filter((r) => r.id !== rule.id),
              })
            }
          />
        ))}
      </div>
      {condition.mode !== "single" && condition.rules.length < 10 ? (
        <Button
          type="button"
          size="xs"
          variant="outline"
          onClick={() =>
            onChange({
              ...condition,
              rules: [...condition.rules, createDefaultLeaf()],
            })
          }
        >
          <Plus className="size-3" />
          {t("support-ops.workflows.conditions.addRule")}
        </Button>
      ) : null}
    </div>
  );
}
