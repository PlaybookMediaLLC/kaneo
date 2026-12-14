import { useId } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { GetAssistantBudgetResponse } from "../../../api/team/get-assistant-budget";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { Button } from "../../../ui/upstream";
import {
  ProviderKeysFields,
  type ProviderKeysDraft,
} from "./provider-keys-fields";

export interface ProviderKeysInput {
  providerName: string;
  apiKey: string;
  baseUrl?: string;
  chatModel?: string;
  embeddingModel?: string;
}

export interface ProviderKeysFormProps {
  provider: GetAssistantBudgetResponse["provider"];
  onCancel?: () => void;
  onSubmit: (values: ProviderKeysInput) => Promise<PortalProblem | void>;
}

const schema = z.object({
  providerName: z.string().trim().min(1).max(60),
  apiKey: z.string().trim().min(8).max(400),
  baseUrl: z.string().trim().max(300),
  chatModel: z.string().trim().max(120),
  embeddingModel: z.string().trim().max(120),
});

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

export function ProviderKeysForm({
  provider,
  onCancel,
  onSubmit,
}: ProviderKeysFormProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const defaults = initialDraft(provider);

  return (
    <PortalForm<ProviderKeysDraft>
      schema={schema}
      defaultValues={defaults}
      submitKey="ai-studio.budget.saveKey"
      resetOnSuccess
      className="max-w-none gap-4 p-4 [&_button[type=submit]]:ms-auto"
      footer={
        onCancel
          ? () => (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="ms-auto"
                onClick={onCancel}
              >
                {t("ai-studio.common.cancel")}
              </Button>
            )
          : undefined
      }
      onSubmit={(draft) => onSubmit(toPayload(draft))}
    >
      {(form) => <ProviderKeysFields id={id} form={form} />}
    </PortalForm>
  );
}
