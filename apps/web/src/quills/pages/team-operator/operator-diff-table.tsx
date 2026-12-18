import { useTranslation } from "react-i18next";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  cn,
} from "../../ui/upstream";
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
    <div className="rounded-lg border border-border">
      <div className="border-b border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
        {t("operator.proposals.diff.title", {
          count: diff.changedFields.length,
        })}
      </div>
      <Table className="text-left text-xs">
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="h-auto w-36 px-3 py-1.5">
              {t("operator.proposals.diff.fieldHeader")}
            </TableHead>
            <TableHead scope="col" className="h-auto px-3 py-1.5">
              {t("operator.proposals.diff.beforeHeader")}
            </TableHead>
            <TableHead scope="col" className="h-auto px-3 py-1.5">
              {t("operator.proposals.diff.afterHeader")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="font-mono">
          {diff.entries.map((entry) => {
            const beforeText = formatDiffValue(entry.before, emptyLabel);
            const afterText = formatDiffValue(entry.after, emptyLabel);
            const hasRemovedBefore = entry.changed && beforeText !== emptyLabel;
            return (
              <TableRow key={entry.field} className="align-top">
                <TableCell className="px-3 py-2 align-top font-medium text-foreground">
                  {entry.field}
                  {!entry.changed ? (
                    <span className="ml-1.5 font-sans text-xs font-normal text-muted-foreground">
                      {`(${t("operator.proposals.diff.unchanged")})`}
                    </span>
                  ) : null}
                </TableCell>
                <TableCell
                  className={cn(
                    "whitespace-pre-wrap break-words px-3 py-2 align-top leading-normal",
                    hasRemovedBefore
                      ? "bg-destructive/10 text-destructive"
                      : "text-muted-foreground",
                  )}
                >
                  {hasRemovedBefore ? `- ${beforeText}` : beforeText}
                </TableCell>
                <TableCell
                  className={cn(
                    "whitespace-pre-wrap break-words px-3 py-2 align-top leading-normal",
                    entry.changed
                      ? "bg-success/10 text-success-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {entry.changed ? `+ ${afterText}` : afterText}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
