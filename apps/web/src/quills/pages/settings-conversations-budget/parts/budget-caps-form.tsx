import { useId } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { GetAssistantBudgetResponse } from "../../../api/team/get-assistant-budget";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { SettingsCard, SettingsSection, cn } from "../../../ui/upstream";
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
  onSave: (values: BudgetCapsValues) => Promise<PortalProblem | void>;
}

const schema = z.object({
  dailyCapUsd: z.string(),
  monthlyCapUsd: z.string(),
  monthlyTokenCap: z.string(),
  alertThresholdPercent: z
    .string()
    .trim()
    .min(1)
    .refine((value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed >= 10 && parsed <= 100;
    }),
  degradeBehavior: z.enum(["pause", "draft_mode", "cheaper_model"]),
  cheaperModel: z.string().max(120),
});

function toDraft(
  config: GetAssistantBudgetResponse["config"],
): BudgetCapsDraft {
  return {
    dailyCapUsd: config.dailyCapUsd === null ? "" : String(config.dailyCapUsd),
    monthlyCapUsd:
      config.monthlyCapUsd === null ? "" : String(config.monthlyCapUsd),
    monthlyTokenCap:
      config.monthlyTokenCap === null ? "" : String(config.monthlyTokenCap),
    alertThresholdPercent: String(config.alertThresholdPercent),
    degradeBehavior: config.degradeBehavior,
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
  onSave,
}: BudgetCapsFormProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const values = toDraft(config);

  return (
    <SettingsSection
      title={t("ai-studio.budget.capsTitle")}
      description={t("ai-studio.budget.capsDescription")}
    >
      <SettingsCard>
        <PortalForm<BudgetCapsDraft>
          schema={schema}
          defaultValues={values}
          values={values}
          submitKey="ai-studio.common.save"
          className={cn(
            "max-w-none gap-4 p-4 [&_button[type=submit]]:self-end",
            !canManage && "[&_button[type=submit]]:hidden",
          )}
          onSubmit={(draft) => {
            const parsedTokens = parseOptionalNumber(draft.monthlyTokenCap);
            return onSave({
              dailyCapUsd: parseOptionalNumber(draft.dailyCapUsd),
              monthlyCapUsd: parseOptionalNumber(draft.monthlyCapUsd),
              monthlyTokenCap: parsedTokens
                ? Math.max(1, Math.round(parsedTokens))
                : null,
              alertThresholdPercent: Math.min(
                100,
                Math.max(10, Math.round(Number(draft.alertThresholdPercent))),
              ),
              degradeBehavior: draft.degradeBehavior,
              cheaperModel: draft.cheaperModel.trim() || null,
            });
          }}
        >
          {(form) => (
            <BudgetCapsFields id={id} form={form} disabled={!canManage} />
          )}
        </PortalForm>
      </SettingsCard>
    </SettingsSection>
  );
}
