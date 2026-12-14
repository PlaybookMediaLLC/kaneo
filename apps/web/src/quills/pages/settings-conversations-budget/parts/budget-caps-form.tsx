import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetAssistantBudgetResponse } from "../../../api/team/assistant-budget";
import { Button, SettingsCard, SettingsSection } from "../../../ui/upstream";
import {
  BudgetCapsFields,
  type BudgetCapsDraft,
  type DegradeBehavior,
} from "./budget-caps-fields";

export interface BudgetCapsValues {
  dailyCapUsd: number | null;
  monthlyCapUsd: number | null;
  monthlyTokenCap: number | null;
  alertThresholdPercent: number;
  degradeBehavior: DegradeBehavior;
  cheaperModel: string | null;
}

export interface BudgetCapsFormProps {
  config: GetAssistantBudgetResponse["config"];
  canManage: boolean;
  saving: boolean;
  onSave: (values: BudgetCapsValues) => Promise<void>;
}

function toDraft(
  config: GetAssistantBudgetResponse["config"],
): BudgetCapsDraft {
  return {
    dailyCap: config.dailyCapUsd === null ? "" : String(config.dailyCapUsd),
    monthlyCap:
      config.monthlyCapUsd === null ? "" : String(config.monthlyCapUsd),
    tokenCap:
      config.monthlyTokenCap === null ? "" : String(config.monthlyTokenCap),
    alertPct: String(config.alertThresholdPercent),
    behavior: config.degradeBehavior,
    cheaperModel: config.cheaperModel ?? "",
  };
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function BudgetCapsForm({
  config,
  canManage,
  saving,
  onSave,
}: BudgetCapsFormProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [draft, setDraft] = useState<BudgetCapsDraft>(() => toDraft(config));

  useEffect(() => {
    setDraft(toDraft(config));
  }, [config]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsedAlert = Math.min(
      100,
      Math.max(10, Math.round(Number(draft.alertPct) || 80)),
    );
    const parsedTokens = parseOptionalNumber(draft.tokenCap);
    void onSave({
      dailyCapUsd: parseOptionalNumber(draft.dailyCap),
      monthlyCapUsd: parseOptionalNumber(draft.monthlyCap),
      monthlyTokenCap: parsedTokens
        ? Math.max(1, Math.round(parsedTokens))
        : null,
      alertThresholdPercent: parsedAlert,
      degradeBehavior: draft.behavior,
      cheaperModel: draft.cheaperModel.trim() || null,
    });
  };

  return (
    <SettingsSection
      title={t("ai-studio.budget.capsTitle")}
      description={t("ai-studio.budget.capsDescription")}
    >
      <SettingsCard>
        <form onSubmit={handleSubmit} className="space-y-4 p-4">
          <BudgetCapsFields
            id={id}
            draft={draft}
            disabled={!canManage || saving}
            onChange={setDraft}
          />
          {canManage ? (
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={saving}>
                {saving
                  ? t("ai-studio.common.saving")
                  : t("ai-studio.common.save")}
              </Button>
            </div>
          ) : null}
        </form>
      </SettingsCard>
    </SettingsSection>
  );
}
