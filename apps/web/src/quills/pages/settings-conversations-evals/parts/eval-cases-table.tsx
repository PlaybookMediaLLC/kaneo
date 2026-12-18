import { useTranslation } from "react-i18next";
import type { EvalCaseDetailItem } from "../eval-run.type";
import {
  Badge,
  SettingsCard,
  SettingsSection,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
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
        <Table className="text-left">
          <TableHeader>
            <TableRow className="text-xs text-muted-foreground">
              <TableHead scope="col" className="h-auto px-4 py-2.5">
                {t("ai-studio.evals.caseId")}
              </TableHead>
              <TableHead scope="col" className="h-auto px-4 py-2.5">
                {t("ai-studio.evals.caseCategory")}
              </TableHead>
              <TableHead scope="col" className="h-auto px-4 py-2.5">
                {t("ai-studio.evals.caseStatus")}
              </TableHead>
              <TableHead scope="col" className="h-auto px-4 py-2.5">
                {t("ai-studio.evals.caseReason")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {details.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="px-4 py-2.5 font-mono text-xs">
                  {item.id}
                </TableCell>
                <TableCell className="px-4 py-2.5">
                  <Badge variant="outline">
                    {CATEGORY_KEY[item.category]
                      ? t(CATEGORY_KEY[item.category])
                      : item.category}
                  </Badge>
                </TableCell>
                <TableCell className="px-4 py-2.5">
                  <StatusBadge tone={item.passed ? "success" : "destructive"}>
                    {item.passed
                      ? t("ai-studio.evals.passed")
                      : t("ai-studio.evals.failed")}
                  </StatusBadge>
                </TableCell>
                <TableCell className="whitespace-normal px-4 py-2.5 text-xs leading-normal text-muted-foreground">
                  {item.reason ?? "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SettingsCard>
    </SettingsSection>
  );
}
