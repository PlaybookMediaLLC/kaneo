import { useTranslation } from "react-i18next";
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
    <div className="overflow-x-auto rounded-lg border border-border">
      <div className="border-b border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
        {t("ai-studio.pendingActions.previewChanges", {
          count: previewDiff.recordCount,
        })}
      </div>
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th scope="col" className="px-3 py-1.5 font-medium">
              {t("ai-studio.pendingActions.fieldHeader")}
            </th>
            <th scope="col" className="px-3 py-1.5 font-medium">
              {t("ai-studio.pendingActions.beforeHeader")}
            </th>
            <th scope="col" className="px-3 py-1.5 font-medium">
              {t("ai-studio.pendingActions.afterHeader")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border font-mono">
          {previewDiff.fields.map((diff) => (
            <tr key={diff.field}>
              <td className="px-3 py-1.5">{diff.field}</td>
              <td className="px-3 py-1.5 text-muted-foreground">
                {formatPreviewValue(diff.before)}
              </td>
              <td className="px-3 py-1.5 font-medium">
                {formatPreviewValue(diff.after)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
