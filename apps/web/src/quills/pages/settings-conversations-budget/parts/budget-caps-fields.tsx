import { useTranslation } from "react-i18next";
import {
  Field,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";

export type DegradeBehavior = "pause" | "draft_mode" | "cheaper_model";
const BEHAVIORS: readonly DegradeBehavior[] = [
  "pause",
  "draft_mode",
  "cheaper_model",
];

export interface BudgetCapsDraft {
  dailyCap: string;
  monthlyCap: string;
  tokenCap: string;
  alertPct: string;
  behavior: DegradeBehavior;
  cheaperModel: string;
}

export interface BudgetCapsFieldsProps {
  id: string;
  draft: BudgetCapsDraft;
  disabled: boolean;
  onChange: (next: BudgetCapsDraft) => void;
}

export function BudgetCapsFields({
  id,
  draft,
  disabled,
  onChange,
}: BudgetCapsFieldsProps) {
  const { t } = useTranslation("quills");
  const behaviorOptions = BEHAVIORS.map((value) => ({
    value,
    label: t(`ai-studio.budget.degradeModes.${value}`),
  }));

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${id}-daily`}>
            {t("ai-studio.budget.dailyCapUsd")}
          </FieldLabel>
          <Input
            id={`${id}-daily`}
            type="number"
            min={0}
            step="0.01"
            disabled={disabled}
            value={draft.dailyCap}
            onChange={(e) => onChange({ ...draft, dailyCap: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-monthly`}>
            {t("ai-studio.budget.monthlyCapUsd")}
          </FieldLabel>
          <Input
            id={`${id}-monthly`}
            type="number"
            min={0}
            step="0.01"
            disabled={disabled}
            value={draft.monthlyCap}
            onChange={(e) => onChange({ ...draft, monthlyCap: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-tokens`}>
            {t("ai-studio.budget.monthlyTokenCap")}
          </FieldLabel>
          <Input
            id={`${id}-tokens`}
            type="number"
            min={1}
            step={1}
            disabled={disabled}
            value={draft.tokenCap}
            onChange={(e) => onChange({ ...draft, tokenCap: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-alert`}>
            {t("ai-studio.budget.alertThresholdPercent")}
          </FieldLabel>
          <Input
            id={`${id}-alert`}
            type="number"
            min={10}
            max={100}
            step={1}
            disabled={disabled}
            value={draft.alertPct}
            onChange={(e) => onChange({ ...draft, alertPct: e.target.value })}
          />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel>{t("ai-studio.budget.degradeBehavior")}</FieldLabel>
          <Select
            items={behaviorOptions}
            value={draft.behavior}
            disabled={disabled}
            onValueChange={(value) => {
              if (value)
                onChange({ ...draft, behavior: value as DegradeBehavior });
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {behaviorOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        {draft.behavior === "cheaper_model" ? (
          <Field>
            <FieldLabel htmlFor={`${id}-cheaper`}>
              {t("ai-studio.budget.cheaperModel")}
            </FieldLabel>
            <Input
              id={`${id}-cheaper`}
              maxLength={120}
              disabled={disabled}
              placeholder={t("ai-studio.budget.cheaperModelPlaceholder")}
              value={draft.cheaperModel}
              onChange={(e) =>
                onChange({ ...draft, cheaperModel: e.target.value })
              }
            />
          </Field>
        ) : null}
      </div>
    </>
  );
}
