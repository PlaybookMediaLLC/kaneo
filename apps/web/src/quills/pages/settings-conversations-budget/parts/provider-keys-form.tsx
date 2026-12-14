import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetAssistantBudgetResponse } from "../../../api/team/assistant-budget";
import { Button, Field, FieldLabel, Input } from "../../../ui/upstream";

export interface ProviderKeysInput {
  providerName: string;
  apiKey: string;
  baseUrl?: string;
  chatModel?: string;
  embeddingModel?: string;
}

export interface ProviderKeysFormProps {
  provider: GetAssistantBudgetResponse["provider"];
  saving: boolean;
  onCancel?: () => void;
  onSubmit: (values: ProviderKeysInput) => Promise<void>;
}

interface ProviderKeysDraft {
  providerName: string;
  apiKey: string;
  baseUrl: string;
  chatModel: string;
  embeddingModel: string;
}

function initialDraft(
  provider: GetAssistantBudgetResponse["provider"],
): ProviderKeysDraft {
  return {
    providerName: provider.providerName ?? "",
    apiKey: "",
    baseUrl: provider.baseUrl ?? "",
    chatModel: provider.chatModel ?? "",
    embeddingModel: provider.embeddingModel ?? "",
  };
}

function toPayload(draft: ProviderKeysDraft): ProviderKeysInput {
  return {
    providerName: draft.providerName.trim(),
    apiKey: draft.apiKey.trim(),
    ...(draft.baseUrl.trim() ? { baseUrl: draft.baseUrl.trim() } : {}),
    ...(draft.chatModel.trim() ? { chatModel: draft.chatModel.trim() } : {}),
    ...(draft.embeddingModel.trim()
      ? { embeddingModel: draft.embeddingModel.trim() }
      : {}),
  };
}

function ProviderKeysFields({
  id,
  draft,
  onChange,
}: {
  id: string;
  draft: ProviderKeysDraft;
  onChange: (next: ProviderKeysDraft) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${id}-provider`}>
            {t("ai-studio.budget.providerName")}
          </FieldLabel>
          <Input
            id={`${id}-provider`}
            maxLength={60}
            required
            placeholder={t("ai-studio.budget.providerNamePlaceholder")}
            value={draft.providerName}
            onChange={(e) =>
              onChange({ ...draft, providerName: e.target.value })
            }
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-apikey`}>
            {t("ai-studio.budget.apiKey")}
          </FieldLabel>
          <Input
            id={`${id}-apikey`}
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={400}
            required
            placeholder={t("ai-studio.budget.apiKeyPlaceholder")}
            value={draft.apiKey}
            onChange={(e) => onChange({ ...draft, apiKey: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-baseurl`}>
            {t("ai-studio.budget.baseUrl")}
          </FieldLabel>
          <Input
            id={`${id}-baseurl`}
            type="url"
            maxLength={300}
            placeholder={t("ai-studio.budget.baseUrlPlaceholder")}
            value={draft.baseUrl}
            onChange={(e) => onChange({ ...draft, baseUrl: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-chat`}>
            {t("ai-studio.budget.chatModel")}
          </FieldLabel>
          <Input
            id={`${id}-chat`}
            maxLength={120}
            placeholder={t("ai-studio.budget.chatModelPlaceholder")}
            value={draft.chatModel}
            onChange={(e) => onChange({ ...draft, chatModel: e.target.value })}
          />
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor={`${id}-embed`}>
          {t("ai-studio.budget.embeddingModel")}
        </FieldLabel>
        <Input
          id={`${id}-embed`}
          maxLength={120}
          placeholder={t("ai-studio.budget.embeddingModelPlaceholder")}
          value={draft.embeddingModel}
          onChange={(e) =>
            onChange({ ...draft, embeddingModel: e.target.value })
          }
        />
      </Field>
    </>
  );
}

export function ProviderKeysForm({
  provider,
  saving,
  onCancel,
  onSubmit,
}: ProviderKeysFormProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [draft, setDraft] = useState(() => initialDraft(provider));

  useEffect(() => {
    setDraft(initialDraft(provider));
  }, [provider]);

  const canSubmit =
    draft.providerName.trim().length > 0 &&
    draft.apiKey.trim().length >= 8 &&
    !saving;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    await onSubmit(toPayload(draft));
    setDraft((prev) => ({ ...prev, apiKey: "" }));
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-4">
      <ProviderKeysFields id={id} draft={draft} onChange={setDraft} />
      <div className="flex justify-end gap-2">
        {onCancel ? (
          <Button type="button" size="sm" variant="outline" onClick={onCancel}>
            {t("ai-studio.common.cancel")}
          </Button>
        ) : null}
        <Button type="submit" size="sm" disabled={!canSubmit}>
          {saving
            ? t("ai-studio.common.saving")
            : t("ai-studio.budget.saveKey")}
        </Button>
      </div>
    </form>
  );
}
