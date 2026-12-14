import { useTranslation } from "react-i18next";
import type { EvalCaseDetailItem } from "../eval-run.type";
import {
  Badge,
  SettingsCard,
  SettingsSection,
  StatusBadge,
} from "../../../ui/upstream";

const CATEGORY_KEY: Record<string, string> = {
  grounding: "ai-studio.evals.categories.grounding",
  escalation: "ai-studio.evals.categories.escalation",
  decline: "ai-studio.evals.categories.decline",
  tool_allowlist: "ai-studio.evals.categories.tool_allowlist",
};

export interface EvalCasesTableProps {
  details: EvalCaseDetailItem[];
}

export function EvalCasesTable({ details }: EvalCasesTableProps) {
  const { t } = useTranslation("quills");

  return (
    <SettingsSection title={t("ai-studio.evals.casesTitle")}>
      <SettingsCard>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th scope="col" className="px-4 py-2.5 font-medium">
                  {t("ai-studio.evals.caseId")}
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  {t("ai-studio.evals.caseCategory")}
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  {t("ai-studio.evals.caseStatus")}
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  {t("ai-studio.evals.caseReason")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {details.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-2.5 font-mono text-xs">{item.id}</td>
                  <td className="px-4 py-2.5">
                    <Badge variant="outline">
                      {CATEGORY_KEY[item.category]
                        ? t(CATEGORY_KEY[item.category])
                        : item.category}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge tone={item.passed ? "success" : "destructive"}>
                      {item.passed
                        ? t("ai-studio.evals.passed")
                        : t("ai-studio.evals.failed")}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">
                    {item.reason ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SettingsCard>
    </SettingsSection>
  );
}
