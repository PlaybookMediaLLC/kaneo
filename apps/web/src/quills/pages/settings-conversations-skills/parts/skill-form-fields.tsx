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
import type { SelectableToolOption } from "../use-available-tools";
import type { SkillFormValues } from "./skill-dialog";
import { ToolPicker } from "./tool-picker";

const PROMPT_BUDGET = 2000;

export interface SkillFormFieldsProps {
  id: string;
  values: SkillFormValues;
  builtinTools: SelectableToolOption[];
  connectorTools: SelectableToolOption[];
  onChange: (next: SkillFormValues) => void;
}

function SkillAssignmentsGroup({
  id,
  values,
  onChange,
}: {
  id: string;
  values: SkillFormValues;
  onChange: (next: SkillFormValues) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <p className="text-sm font-medium">{t("ai-studio.skills.assignments")}</p>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={`${id}-agent`} className="flex flex-col">
          <span>{t("ai-studio.skills.assignAgent")}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {t("ai-studio.skills.assignAgentHelp")}
          </span>
        </Label>
        <Switch
          id={`${id}-agent`}
          checked={values.assignments.agent}
          onCheckedChange={(agent) =>
            onChange({
              ...values,
              assignments: { ...values.assignments, agent },
            })
          }
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={`${id}-copilot`} className="flex flex-col">
          <span>{t("ai-studio.skills.assignCopilot")}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {t("ai-studio.skills.assignCopilotHelp")}
          </span>
        </Label>
        <Switch
          id={`${id}-copilot`}
          checked={values.assignments.copilot}
          onCheckedChange={(copilot) =>
            onChange({
              ...values,
              assignments: { ...values.assignments, copilot },
            })
          }
        />
      </div>
    </div>
  );
}

export function SkillFormFields({
  id,
  values,
  builtinTools,
  connectorTools,
  onChange,
}: SkillFormFieldsProps) {
  const { t } = useTranslation("quills");
  const charCount = values.instructions.length;
  const overBudget = charCount > PROMPT_BUDGET;

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${id}-name`}>
          {t("ai-studio.skills.name")}
        </FieldLabel>
        <Input
          id={`${id}-name`}
          maxLength={80}
          required
          placeholder={t("ai-studio.skills.namePlaceholder")}
          value={values.name}
          onChange={(e) => onChange({ ...values, name: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-when`}>
          {t("ai-studio.skills.whenToUse")}
        </FieldLabel>
        <Input
          id={`${id}-when`}
          maxLength={240}
          required
          placeholder={t("ai-studio.skills.whenToUsePlaceholder")}
          value={values.whenToUse}
          onChange={(e) => onChange({ ...values, whenToUse: e.target.value })}
        />
      </Field>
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
          placeholder={t("ai-studio.skills.instructionsPlaceholder")}
          value={values.instructions}
          onChange={(e) =>
            onChange({ ...values, instructions: e.target.value })
          }
        />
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
