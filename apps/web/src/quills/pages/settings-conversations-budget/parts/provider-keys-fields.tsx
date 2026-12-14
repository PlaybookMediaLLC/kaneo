import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Field, FieldLabel, Input } from "../../../ui/upstream";

export interface ProviderKeysDraft {
  providerName: string;
  apiKey: string;
  baseUrl: string;
  chatModel: string;
  embeddingModel: string;
}

export interface ProviderKeysFieldsProps {
  id: string;
  form: UseFormReturn<ProviderKeysDraft>;
}

export function ProviderKeysFields({ id, form }: ProviderKeysFieldsProps) {
  const { t } = useTranslation("quills");
  const nameError = form.formState.errors.providerName?.message;
  const keyError = form.formState.errors.apiKey?.message;
  const urlError = form.formState.errors.baseUrl?.message;
  const chatError = form.formState.errors.chatModel?.message;
  const embedError = form.formState.errors.embeddingModel?.message;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field invalid={Boolean(nameError)}>
          <FieldLabel htmlFor={`${id}-provider`}>
            {t("ai-studio.budget.providerName")}
          </FieldLabel>
          <Input
            id={`${id}-provider`}
            maxLength={60}
            aria-invalid={Boolean(nameError)}
            placeholder={t("ai-studio.budget.providerNamePlaceholder")}
            {...form.register("providerName")}
          />
          {nameError ? (
            <p role="alert" className="text-xs text-destructive">
              {String(nameError)}
            </p>
          ) : null}
        </Field>
        <Field invalid={Boolean(keyError)}>
          <FieldLabel htmlFor={`${id}-apikey`}>
            {t("ai-studio.budget.apiKey")}
          </FieldLabel>
          <Input
            id={`${id}-apikey`}
            type="password"
            autoComplete="new-password"
            maxLength={400}
            aria-invalid={Boolean(keyError)}
            placeholder={t("ai-studio.budget.apiKeyPlaceholder")}
            {...form.register("apiKey")}
          />
          {keyError ? (
            <p role="alert" className="text-xs text-destructive">
              {String(keyError)}
            </p>
          ) : null}
        </Field>
        <Field invalid={Boolean(urlError)}>
          <FieldLabel htmlFor={`${id}-baseurl`}>
            {t("ai-studio.budget.baseUrl")}
          </FieldLabel>
          <Input
            id={`${id}-baseurl`}
            type="url"
            maxLength={300}
            aria-invalid={Boolean(urlError)}
            placeholder={t("ai-studio.budget.baseUrlPlaceholder")}
            {...form.register("baseUrl")}
          />
          {urlError ? (
            <p role="alert" className="text-xs text-destructive">
              {String(urlError)}
            </p>
          ) : null}
        </Field>
        <Field invalid={Boolean(chatError)}>
          <FieldLabel htmlFor={`${id}-chat`}>
            {t("ai-studio.budget.chatModel")}
          </FieldLabel>
          <Input
            id={`${id}-chat`}
            maxLength={120}
            aria-invalid={Boolean(chatError)}
            placeholder={t("ai-studio.budget.chatModelPlaceholder")}
            {...form.register("chatModel")}
          />
          {chatError ? (
            <p role="alert" className="text-xs text-destructive">
              {String(chatError)}
            </p>
          ) : null}
        </Field>
      </div>
      <Field invalid={Boolean(embedError)}>
        <FieldLabel htmlFor={`${id}-embed`}>
          {t("ai-studio.budget.embeddingModel")}
        </FieldLabel>
        <Input
          id={`${id}-embed`}
          maxLength={120}
          aria-invalid={Boolean(embedError)}
          placeholder={t("ai-studio.budget.embeddingModelPlaceholder")}
          {...form.register("embeddingModel")}
        />
        {embedError ? (
          <p role="alert" className="text-xs text-destructive">
            {String(embedError)}
          </p>
        ) : null}
      </Field>
    </>
  );
}
