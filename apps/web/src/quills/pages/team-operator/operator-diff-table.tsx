import { useTranslation } from "react-i18next";
import { cn } from "../../ui/upstream";
import type { OperatorProposalItem } from "./operator-api-types";
import { formatDiffValue } from "./operator-types";

export interface OperatorDiffTableProps {
  diff: OperatorProposalItem["diff"];
}

export function OperatorDiffTable({ diff }: OperatorDiffTableProps) {
  const { t } = useTranslation("quills");
  if (diff.entries.length === 0) return null;
  const emptyLabel = t("operator.proposals.diff.emptyValue");

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <div className="border-b border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
        {t("operator.proposals.diff.title", {
          count: diff.changedFields.length,
        })}
      </div>
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th scope="col" className="w-36 px-3 py-1.5 font-medium">
              {t("operator.proposals.diff.fieldHeader")}
            </th>
            <th scope="col" className="px-3 py-1.5 font-medium">
              {t("operator.proposals.diff.beforeHeader")}
            </th>
            <th scope="col" className="px-3 py-1.5 font-medium">
              {t("operator.proposals.diff.afterHeader")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border font-mono">
          {diff.entries.map((entry) => {
            const beforeText = formatDiffValue(entry.before, emptyLabel);
            const afterText = formatDiffValue(entry.after, emptyLabel);
            const hasRemovedBefore = entry.changed && beforeText !== emptyLabel;
            return (
              <tr key={entry.field} className="align-top">
                <td className="px-3 py-2 font-medium text-foreground">
                  {entry.field}
                  {!entry.changed ? (
                    <span className="ml-1.5 font-sans text-xs font-normal text-muted-foreground">
                      {`(${t("operator.proposals.diff.unchanged")})`}
                    </span>
                  ) : null}
                </td>
                <td
                  className={cn(
                    "whitespace-pre-wrap break-words px-3 py-2",
                    hasRemovedBefore
                      ? "bg-destructive/10 text-destructive"
                      : "text-muted-foreground",
                  )}
                >
                  {hasRemovedBefore ? `- ${beforeText}` : beforeText}
                </td>
                <td
                  className={cn(
                    "whitespace-pre-wrap break-words px-3 py-2",
                    entry.changed
                      ? "bg-success/10 text-success-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {entry.changed ? `+ ${afterText}` : afterText}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
