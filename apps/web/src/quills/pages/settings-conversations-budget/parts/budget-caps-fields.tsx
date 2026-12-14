import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FormSelect } from "../../../ui/form-select";
import { Field, FieldLabel, Input } from "../../../ui/upstream";

export type DegradeBehavior = "pause" | "draft_mode" | "cheaper_model";

export interface BudgetCapsDraft {
  dailyCapUsd: string;
  monthlyCapUsd: string;
  monthlyTokenCap: string;
  alertThresholdPercent: string;
  degradeBehavior: DegradeBehavior;
  cheaperModel: string;
}

export interface BudgetCapsFieldsProps {
  id: string;
  form: UseFormReturn<BudgetCapsDraft>;
  disabled: boolean;
}

export function BudgetCapsFields({
  id,
  form,
  disabled,
}: BudgetCapsFieldsProps) {
  const { t } = useTranslation("quills");
  const behavior = form.watch("degradeBehavior");
  const errors = form.formState.errors;
  const cheaperError = errors.cheaperModel?.message;

  const numericFields = [
    {
      name: "dailyCapUsd" as const,
      suffix: "daily",
      label: t("ai-studio.budget.dailyCapUsd"),
      min: 0,
      step: "0.01",
    },
    {
      name: "monthlyCapUsd" as const,
      suffix: "monthly",
      label: t("ai-studio.budget.monthlyCapUsd"),
      min: 0,
      step: "0.01",
    },
    {
      name: "monthlyTokenCap" as const,
      suffix: "tokens",
      label: t("ai-studio.budget.monthlyTokenCap"),
      min: 1,
      step: 1,
    },
    {
      name: "alertThresholdPercent" as const,
      suffix: "alert",
      label: t("ai-studio.budget.alertThresholdPercent"),
      min: 10,
      max: 100,
      step: 1,
    },
  ];

  const behaviorOptions: readonly { value: DegradeBehavior; label: string }[] =
    [
      { value: "pause", label: t("ai-studio.budget.degradeModes.pause") },
      {
        value: "draft_mode",
        label: t("ai-studio.budget.degradeModes.draft_mode"),
      },
      {
        value: "cheaper_model",
        label: t("ai-studio.budget.degradeModes.cheaper_model"),
      },
    ];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {numericFields.map((field) => {
          const error = errors[field.name]?.message;
          const fieldId = `${id}-${field.suffix}`;
          return (
            <Field key={field.name} invalid={Boolean(error)}>
              <FieldLabel htmlFor={fieldId}>{field.label}</FieldLabel>
              <Input
                id={fieldId}
                type="number"
                min={field.min}
                max={field.max}
                step={field.step}
                disabled={disabled}
                aria-invalid={Boolean(error)}
                {...form.register(field.name)}
              />
              {error ? (
                <p role="alert" className="text-xs text-destructive">
                  {String(error)}
                </p>
              ) : null}
            </Field>
          );
        })}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormSelect
          control={form.control}
          name="degradeBehavior"
          label={t("ai-studio.budget.degradeBehavior")}
          options={behaviorOptions}
        />
        {behavior === "cheaper_model" ? (
          <Field invalid={Boolean(cheaperError)}>
            <FieldLabel htmlFor={`${id}-cheaper`}>
              {t("ai-studio.budget.cheaperModel")}
            </FieldLabel>
            <Input
              id={`${id}-cheaper`}
              maxLength={120}
              disabled={disabled}
              aria-invalid={Boolean(cheaperError)}
              placeholder={t("ai-studio.budget.cheaperModelPlaceholder")}
              {...form.register("cheaperModel")}
            />
            {cheaperError ? (
              <p role="alert" className="text-xs text-destructive">
                {String(cheaperError)}
              </p>
            ) : null}
          </Field>
        ) : null}
      </div>
    </>
  );
}
