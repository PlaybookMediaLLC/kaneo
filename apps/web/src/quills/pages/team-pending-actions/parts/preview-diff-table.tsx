import { useTranslation } from "react-i18next";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../ui/upstream";
import type { PendingActionItem } from "../pending-action.type";

export interface PreviewDiffTableProps {
  previewDiff: NonNullable<PendingActionItem["previewDiff"]>;
}

function formatPreviewValue(value: string | number | boolean | null) {
  return value === null ? "—" : String(value);
}

export function PreviewDiffTable({ previewDiff }: PreviewDiffTableProps) {
  const { t } = useTranslation("quills");
  if (previewDiff.fields.length === 0) return null;
  return (
    <div className="rounded-lg border border-border">
      <div className="border-b border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
        {t("ai-studio.pendingActions.previewChanges", {
          count: previewDiff.recordCount,
        })}
      </div>
      <Table className="text-left text-xs">
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="h-auto px-3 py-1.5">
              {t("ai-studio.pendingActions.fieldHeader")}
            </TableHead>
            <TableHead scope="col" className="h-auto px-3 py-1.5">
              {t("ai-studio.pendingActions.beforeHeader")}
            </TableHead>
            <TableHead scope="col" className="h-auto px-3 py-1.5">
              {t("ai-studio.pendingActions.afterHeader")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="font-mono">
          {previewDiff.fields.map((diff) => (
            <TableRow key={diff.field}>
              <TableCell className="whitespace-normal px-3 py-1.5 leading-normal">
                {diff.field}
              </TableCell>
              <TableCell className="whitespace-normal px-3 py-1.5 leading-normal text-muted-foreground">
                {formatPreviewValue(diff.before)}
              </TableCell>
              <TableCell className="whitespace-normal px-3 py-1.5 font-medium leading-normal">
                {formatPreviewValue(diff.after)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
