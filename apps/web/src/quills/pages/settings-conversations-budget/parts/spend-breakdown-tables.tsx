import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { GetAssistantBudgetResponse } from "../../../api/team/get-assistant-budget";
import { teamHref } from "../../../team/team-href";
import { SettingsCard, SettingsSection } from "../../../ui/upstream";

type TopConversationRow =
  GetAssistantBudgetResponse["usage"]["topConversations"][number] & {
    subject?: string | null;
  };

export interface SpendBreakdownTablesProps {
  workspaceId: string;
  byStep: GetAssistantBudgetResponse["usage"]["byStep"];
  topConversations: TopConversationRow[];
}

const LINK_CLASS =
  "underline decoration-muted-foreground/50 underline-offset-2 hover:decoration-foreground";

function formatUsd(amount: number) {
  return `$${amount.toFixed(amount < 1 && amount > 0 ? 4 : 2)}`;
}

function conversationDisplay(row: TopConversationRow) {
  const subject = row.subject?.trim() || null;
  const shortId =
    row.conversationId.length > 24
      ? `${row.conversationId.slice(0, 22)}…`
      : row.conversationId;
  return { subject, shortId };
}

function buildConversationRows(
  workspaceId: string,
  topConversations: TopConversationRow[],
) {
  return topConversations.map((row) => {
    const { subject, shortId } = conversationDisplay(row);
    const href = teamHref(
      workspaceId,
      `/conversations/${encodeURIComponent(row.conversationId)}`,
    );
    return {
      key: row.conversationId,
      calls: row.calls,
      totalTokens: row.totalTokens,
      spendUsd: row.spendUsd,
      subject,
      shortId,
      href,
      rawId: row.conversationId,
    };
  });
}

export function SpendBreakdownTables({
  workspaceId,
  byStep,
  topConversations,
}: SpendBreakdownTablesProps) {
  const { t } = useTranslation("quills");
  const tables = [
    {
      key: "by-step",
      title: t("ai-studio.budget.byStepTitle"),
      firstCol: t("ai-studio.budget.colStep"),
      rows: byStep.map((row) => ({
        key: row.step,
        calls: row.calls,
        totalTokens: row.totalTokens,
        spendUsd: row.spendUsd,
        cell: <span className="font-mono text-xs">{row.step}</span>,
      })),
    },
    {
      key: "top-conversations",
      title: t("ai-studio.budget.topConversationsTitle"),
      firstCol: t("ai-studio.budget.colConversation"),
      rows: buildConversationRows(workspaceId, topConversations).map((row) => ({
        key: row.key,
        calls: row.calls,
        totalTokens: row.totalTokens,
        spendUsd: row.spendUsd,
        cell: (
          <div className="text-xs">
            <Link
              to={row.href}
              title={row.rawId}
              className={
                row.subject
                  ? `font-medium ${LINK_CLASS}`
                  : `font-mono ${LINK_CLASS}`
              }
            >
              {row.subject ?? row.rawId}
            </Link>
            {row.subject ? (
              <span
                className="block truncate font-mono text-xs text-muted-foreground"
                title={row.rawId}
              >
                {row.shortId}
              </span>
            ) : null}
          </div>
        ),
      })),
    },
  ];

  return (
    <SettingsSection title={t("ai-studio.budget.breakdownTitle")}>
      {tables.map((table) => (
        <SettingsCard key={table.key}>
          <div className="border-b border-border px-4 py-2.5 text-xs font-medium text-muted-foreground">
            {table.title}
          </div>
          {table.rows.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-muted-foreground">
              {t("ai-studio.budget.noUsageYet")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th scope="col" className="px-4 py-2 font-medium">
                      {table.firstCol}
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2 text-right font-medium"
                    >
                      {t("ai-studio.budget.colCalls")}
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2 text-right font-medium"
                    >
                      {t("ai-studio.budget.colTokens")}
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2 text-right font-medium"
                    >
                      {t("ai-studio.budget.colSpend")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {table.rows.map((row) => (
                    <tr key={row.key}>
                      <td className="px-4 py-2">{row.cell}</td>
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
      ))}
    </SettingsSection>
  );
}
