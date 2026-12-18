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
import { DECLINE_POLICY_LABEL_KEYS } from "../guardrails-helpers";
import type { DeclineTopicDraft } from "../guardrails.type";

export interface DeclineTopicFieldsProps {
  form: UseFormReturn<DeclineTopicDraft>;
  isEditing: boolean;
}

export function DeclineTopicFields({
  form,
  isEditing,
}: DeclineTopicFieldsProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const slugError = form.formState.errors.slug?.message;
  const labelError = form.formState.errors.label?.message;
  const examplesInvalid = Boolean(form.formState.errors.examplesText);
  const policyOptions = [
    {
      value: "quote_only" as const,
      label: t(DECLINE_POLICY_LABEL_KEYS.quote_only),
    },
    {
      value: "always_handoff" as const,
      label: t(DECLINE_POLICY_LABEL_KEYS.always_handoff),
    },
  ];

  return (
    <>
      {!isEditing ? (
        <Field invalid={Boolean(slugError)}>
          <FieldLabel htmlFor={`${id}-slug`}>
            {t("ai-studio.guardrails.decline.slug")}
          </FieldLabel>
          <Controller
            control={form.control}
            name="slug"
            render={({ field }) => (
              <Input
                id={`${id}-slug`}
                maxLength={64}
                autoComplete="off"
                aria-invalid={Boolean(slugError)}
                placeholder={t("ai-studio.guardrails.decline.slugPlaceholder")}
                name={field.name}
                ref={field.ref}
                value={field.value}
                onBlur={field.onBlur}
                onChange={(event) =>
                  field.onChange(event.target.value.toLowerCase())
                }
              />
            )}
          />
          <FieldDescription>
            {t("ai-studio.guardrails.decline.slugHelp")}
          </FieldDescription>
          {slugError ? (
            <p role="alert" className="text-sm text-destructive">
              {String(slugError)}
            </p>
          ) : null}
        </Field>
      ) : null}
      <Field invalid={Boolean(labelError)}>
        <FieldLabel htmlFor={`${id}-label`}>
          {t("ai-studio.guardrails.decline.label")}
        </FieldLabel>
        <Input
          id={`${id}-label`}
          maxLength={120}
          autoComplete="off"
          aria-invalid={Boolean(labelError)}
          placeholder={t("ai-studio.guardrails.decline.labelPlaceholder")}
          {...form.register("label")}
        />
        {labelError ? (
          <p role="alert" className="text-sm text-destructive">
            {String(labelError)}
          </p>
        ) : null}
      </Field>
      <FormSelect
        control={form.control}
        name="policy"
        label={t("ai-studio.guardrails.decline.policy")}
        options={policyOptions}
      />
      <Field invalid={examplesInvalid}>
        <FieldLabel htmlFor={`${id}-examples`}>
          {t("ai-studio.guardrails.decline.examples")}
        </FieldLabel>
        <Textarea
          id={`${id}-examples`}
          rows={4}
          aria-invalid={examplesInvalid}
          placeholder={t("ai-studio.guardrails.decline.examplesPlaceholder")}
          {...form.register("examplesText")}
        />
        <FieldDescription>
          {t("ai-studio.guardrails.decline.examplesHelp")}
        </FieldDescription>
        {examplesInvalid ? (
          <p role="alert" className="text-sm text-destructive">
            {t("ai-studio.guardrails.decline.examplesMinLengthError")}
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
