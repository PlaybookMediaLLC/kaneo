import { KeyRound, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetAssistantBudgetResponse } from "../../../api/team/get-assistant-budget";
import type { PortalProblem } from "../../../core/types";
import {
  Button,
  ConfirmDialog,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  StatusBadge,
} from "../../../ui/upstream";
import { ProviderKeysForm, type ProviderKeysInput } from "./provider-keys-form";

export type { ProviderKeysInput };

export interface ProviderKeysSectionProps {
  provider: GetAssistantBudgetResponse["provider"];
  canManage: boolean;
  removing: boolean;
  onSaveKey: (values: ProviderKeysInput) => Promise<PortalProblem | void>;
  onRemoveKey: () => Promise<void>;
}

export function ProviderKeysSection({
  provider,
  canManage,
  removing,
  onSaveKey,
  onRemoveKey,
}: ProviderKeysSectionProps) {
  const { t } = useTranslation("quills");
  const [editing, setEditing] = useState(!provider.hasCustomKey);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    setEditing(!provider.hasCustomKey);
  }, [provider.hasCustomKey]);

  const metadata = [
    provider.baseUrl,
    provider.chatModel,
    provider.embeddingModel,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <SettingsSection
      title={t("ai-studio.budget.byokTitle")}
      description={t("ai-studio.budget.byokDescription")}
    >
      <SettingsCard>
        <SettingsRow
          icon={<KeyRound aria-hidden="true" />}
          title={
            provider.providerName ?? t("ai-studio.budget.byokManagedTitle")
          }
          description={provider.hasCustomKey && metadata ? metadata : undefined}
          badge={
            <StatusBadge tone={provider.hasCustomKey ? "success" : "neutral"}>
              {provider.hasCustomKey
                ? t("ai-studio.budget.byokActiveBadge")
                : t("ai-studio.budget.byokManagedBadge")}
            </StatusBadge>
          }
        >
          {canManage && provider.hasCustomKey ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setEditing((value) => !value)}
              >
                {t("ai-studio.budget.replaceKey")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive-outline"
                onClick={() => setConfirmRemove(true)}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                {t("ai-studio.budget.removeKey")}
              </Button>
            </>
          ) : null}
        </SettingsRow>
        {canManage && editing ? (
          <ProviderKeysForm
            provider={provider}
            onCancel={
              provider.hasCustomKey ? () => setEditing(false) : undefined
            }
            onSubmit={async (values) => {
              const problem = await onSaveKey(values);
              if (!problem) setEditing(false);
              return problem;
            }}
          />
        ) : null}
      </SettingsCard>
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={t("ai-studio.budget.removeKeyTitle")}
        description={t("ai-studio.budget.removeKeyDescription")}
        confirmLabel={t("ai-studio.budget.removeKey")}
        pendingLabel={t("ai-studio.common.deleting")}
        pending={removing}
        onConfirm={() => {
          void onRemoveKey().then(() => setConfirmRemove(false));
        }}
      />
    </SettingsSection>
  );
}
