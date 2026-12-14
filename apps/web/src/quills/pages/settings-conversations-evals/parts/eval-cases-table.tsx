import { useTranslation } from "react-i18next";
import type { EvalCaseDetailItem } from "../../../api/team/eval-runs";
import {
  Badge,
  SettingsCard,
  SettingsSection,
  StatusBadge,
} from "../../../ui/upstream";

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
                      {t(`ai-studio.evals.categories.${item.category}`)}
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
