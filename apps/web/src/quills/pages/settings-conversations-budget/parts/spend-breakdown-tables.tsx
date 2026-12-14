import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { GetAssistantBudgetResponse } from "../../../api/team/get-assistant-budget";
import { teamHref } from "../../../team/team-href";
import { SettingsCard, SettingsSection } from "../../../ui/upstream";

export interface SpendBreakdownTablesProps {
  workspaceId: string;
  byStep: GetAssistantBudgetResponse["usage"]["byStep"];
  topConversations: GetAssistantBudgetResponse["usage"]["topConversations"];
}

function formatUsd(amount: number) {
  return `$${amount.toFixed(amount < 1 && amount > 0 ? 4 : 2)}`;
}

export function SpendBreakdownTables({
  workspaceId,
  byStep,
  topConversations,
}: SpendBreakdownTablesProps) {
  const { t } = useTranslation("quills");

  return (
    <SettingsSection title={t("ai-studio.budget.breakdownTitle")}>
      <SettingsCard>
        <div className="border-b border-border px-4 py-2.5 text-xs font-medium text-muted-foreground">
          {t("ai-studio.budget.byStepTitle")}
        </div>
        {byStep.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            {t("ai-studio.budget.noUsageYet")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium">
                    {t("ai-studio.budget.colStep")}
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    {t("ai-studio.budget.colCalls")}
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    {t("ai-studio.budget.colTokens")}
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    {t("ai-studio.budget.colSpend")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {byStep.map((row) => (
                  <tr key={row.step}>
                    <td className="px-4 py-2 font-mono text-xs">{row.step}</td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {row.calls.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {row.totalTokens.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs tabular-nums">
                      {formatUsd(row.spendUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SettingsCard>

      <SettingsCard>
        <div className="border-b border-border px-4 py-2.5 text-xs font-medium text-muted-foreground">
          {t("ai-studio.budget.topConversationsTitle")}
        </div>
        {topConversations.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            {t("ai-studio.budget.noUsageYet")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium">
                    {t("ai-studio.budget.colConversation")}
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    {t("ai-studio.budget.colCalls")}
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    {t("ai-studio.budget.colTokens")}
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    {t("ai-studio.budget.colSpend")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {topConversations.map((row) => (
                  <tr key={row.conversationId}>
                    <td className="px-4 py-2 font-mono text-xs">
                      <Link
                        to={teamHref(
                          workspaceId,
                          `/conversations/${encodeURIComponent(row.conversationId)}`,
                        )}
                        className="underline decoration-muted-foreground/50 underline-offset-2 hover:decoration-foreground"
                      >
                        {row.conversationId}
                      </Link>
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {row.calls.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {row.totalTokens.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs tabular-nums">
                      {formatUsd(row.spendUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SettingsCard>
    </SettingsSection>
  );
}
