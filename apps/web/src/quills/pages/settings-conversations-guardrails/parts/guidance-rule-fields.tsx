import { useId } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FormSelect } from "../../../ui/form-select";
import {
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  Label,
  Switch,
  Textarea,
} from "../../../ui/upstream";
import type { GuidanceRuleDraft } from "../guardrails.type";

export interface GuidanceRuleFieldsProps {
  form: UseFormReturn<GuidanceRuleDraft>;
}

export function GuidanceRuleFields({ form }: GuidanceRuleFieldsProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const nameError = form.formState.errors.name?.message;
  const instructionError = form.formState.errors.instruction?.message;
  const agentOptions = [
    { value: "agent" as const, label: t("ai-studio.common.agent") },
    { value: "copilot" as const, label: t("ai-studio.common.copilot") },
  ];

  return (
    <>
      <Field invalid={Boolean(nameError)}>
        <FieldLabel htmlFor={`${id}-name`}>
          {t("ai-studio.guardrails.guidance.name")}
        </FieldLabel>
        <Input
          id={`${id}-name`}
          maxLength={80}
          autoComplete="off"
          aria-invalid={Boolean(nameError)}
          placeholder={t("ai-studio.guardrails.guidance.namePlaceholder")}
          {...form.register("name")}
        />
        {nameError ? (
          <p role="alert" className="text-sm text-destructive">
            {String(nameError)}
          </p>
        ) : null}
      </Field>
      <FormSelect
        control={form.control}
        name="agent"
        label={t("ai-studio.guardrails.guidance.agent")}
        options={agentOptions}
      />
      <Field>
        <FieldLabel htmlFor={`${id}-when`}>
          {t("ai-studio.guardrails.guidance.appliesWhen")}
        </FieldLabel>
        <Input
          id={`${id}-when`}
          maxLength={500}
          autoComplete="off"
          placeholder={t(
            "ai-studio.guardrails.guidance.appliesWhenPlaceholder",
          )}
          {...form.register("appliesWhen")}
        />
        <FieldDescription>
          {t("ai-studio.guardrails.guidance.appliesWhenHelp")}
        </FieldDescription>
      </Field>
      <Field invalid={Boolean(instructionError)}>
        <FieldLabel htmlFor={`${id}-instruction`}>
          {t("ai-studio.guardrails.guidance.instruction")}
        </FieldLabel>
        <Textarea
          id={`${id}-instruction`}
          rows={4}
          maxLength={1000}
          aria-invalid={Boolean(instructionError)}
          placeholder={t(
            "ai-studio.guardrails.guidance.instructionPlaceholder",
          )}
          {...form.register("instruction")}
        />
        {instructionError ? (
          <p role="alert" className="text-sm text-destructive">
            {String(instructionError)}
          </p>
        ) : null}
      </Field>
      <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
        <Label htmlFor={`${id}-enabled`}>{t("ai-studio.common.enabled")}</Label>
        <Controller
          control={form.control}
          name="enabled"
          render={({ field }) => (
            <Switch
              id={`${id}-enabled`}
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
      </div>
    </>
  );
}
