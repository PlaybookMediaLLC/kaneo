import { useTranslation } from "react-i18next";
import {
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  Label,
  Switch,
  Textarea,
  cn,
} from "../../../ui/upstream";
import type { SelectableToolOption, SkillFormValues } from "../skill.type";
import { SkillAssignmentsGroup } from "./skill-assignments-group";
import { ToolPicker } from "./tool-picker";

const PROMPT_BUDGET = 2000;

export interface SkillFormFieldsProps {
  id: string;
  values: SkillFormValues;
  errors?: {
    name?: string;
    whenToUse?: string;
    instructions?: string;
  };
  builtinTools: SelectableToolOption[];
  connectorTools: SelectableToolOption[];
  onChange: (next: SkillFormValues) => void;
}

function buildTextFields(
  t: (key: string) => string,
  errors?: SkillFormFieldsProps["errors"],
) {
  return [
    {
      key: "name" as const,
      suffix: "name",
      maxLength: 80,
      label: t("ai-studio.skills.name"),
      placeholder: t("ai-studio.skills.namePlaceholder"),
      error: errors?.name,
    },
    {
      key: "whenToUse" as const,
      suffix: "when",
      maxLength: 240,
      label: t("ai-studio.skills.whenToUse"),
      placeholder: t("ai-studio.skills.whenToUsePlaceholder"),
      error: errors?.whenToUse,
    },
  ];
}

export function SkillFormFields({
  id,
  values,
  errors,
  builtinTools,
  connectorTools,
  onChange,
}: SkillFormFieldsProps) {
  const { t } = useTranslation("quills");
  const charCount = values.instructions.length;
  const overBudget = charCount > PROMPT_BUDGET;
  const textFields = buildTextFields(t, errors);

  return (
    <>
      {textFields.map((field) => (
        <Field key={field.key}>
          <FieldLabel htmlFor={`${id}-${field.suffix}`}>
            {field.label}
          </FieldLabel>
          <Input
            id={`${id}-${field.suffix}`}
            maxLength={field.maxLength}
            required
            aria-invalid={Boolean(field.error)}
            placeholder={field.placeholder}
            value={values[field.key]}
            onChange={(e) =>
              onChange({ ...values, [field.key]: e.target.value })
            }
          />
          {field.error ? (
            <p role="alert" className="text-xs text-destructive">
              {field.error}
            </p>
          ) : null}
        </Field>
      ))}
      <Field>
        <div className="flex items-center justify-between gap-2">
          <FieldLabel htmlFor={`${id}-instructions`}>
            {t("ai-studio.skills.instructions")}
          </FieldLabel>
          <span
            className={cn(
              "text-xs tabular-nums",
              overBudget
                ? "font-medium text-warning-foreground"
                : "text-muted-foreground",
            )}
          >
            {t("ai-studio.skills.budgetCounter", { count: charCount })}
          </span>
        </div>
        <Textarea
          id={`${id}-instructions`}
          rows={6}
          maxLength={8000}
          required
          aria-invalid={Boolean(errors?.instructions)}
          placeholder={t("ai-studio.skills.instructionsPlaceholder")}
          value={values.instructions}
          onChange={(e) =>
            onChange({ ...values, instructions: e.target.value })
          }
        />
        {errors?.instructions ? (
          <p role="alert" className="text-xs text-destructive">
            {errors.instructions}
          </p>
        ) : null}
        {overBudget ? (
          <FieldDescription className="text-warning-foreground">
            {t("ai-studio.skills.budgetExceeded")}
          </FieldDescription>
        ) : null}
      </Field>
      <SkillAssignmentsGroup id={id} values={values} onChange={onChange} />
      <div className="space-y-2">
        <p className="text-sm font-medium">
          {t("ai-studio.skills.allowedTools")}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("ai-studio.skills.allowedToolsHelp")}
        </p>
        <ToolPicker
          builtinTools={builtinTools}
          connectorTools={connectorTools}
          selected={values.allowedTools}
          onChange={(allowedTools) => onChange({ ...values, allowedTools })}
        />
      </div>
      <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
        <Label htmlFor={`${id}-enabled`} className="flex flex-col">
          <span>{t("ai-studio.skills.enabledLabel")}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {t("ai-studio.skills.enabledHelp")}
          </span>
        </Label>
        <Switch
          id={`${id}-enabled`}
          checked={values.enabled}
          onCheckedChange={(enabled) => onChange({ ...values, enabled })}
        />
      </div>
    </>
  );
}
