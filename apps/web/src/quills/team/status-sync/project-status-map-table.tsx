import { useTranslation } from "react-i18next";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "../../ui/upstream";
import {
  ProjectStatusMapRow,
  type MultiTaskPolicy,
  type StatusMapRowValue,
  type StatusSyncDirection,
} from "./project-status-map-row";

export type { MultiTaskPolicy, StatusMapRowValue, StatusSyncDirection };

export interface ProjectStatusMapTableProps {
  rows: readonly StatusMapRowValue[];
  postStatuses: readonly { id: string; name: string }[];
  ticketStatuses: readonly { id: string; name: string }[];
  disabled?: boolean;
  onChangeRow: (index: number, patch: Partial<StatusMapRowValue>) => void;
}

const th =
  "border-b border-border px-2 py-2 text-left font-medium text-xs text-muted-foreground";

/** WCAG 2.2 AA column-to-status mapping matrix for one Kaneo project. */
export function ProjectStatusMapTable({
  rows,
  postStatuses,
  ticketStatuses,
  disabled,
  onChangeRow,
}: ProjectStatusMapTableProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="rounded-md border border-border">
      <Table className="border-collapse">
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className={th}>
              {t("settings-product.statusSync.columnHead")}
            </TableHead>
            <TableHead scope="col" className={th}>
              {t("settings-product.statusSync.postStatusHead")}
            </TableHead>
            <TableHead scope="col" className={th}>
              {t("settings-product.statusSync.ticketStatusHead")}
            </TableHead>
            <TableHead scope="col" className={th}>
              {t("settings-product.statusSync.directionHead")}
            </TableHead>
            <TableHead scope="col" className={th}>
              {t("settings-product.statusSync.policyHead")}
            </TableHead>
            <TableHead scope="col" className={th}>
              {t("settings-product.statusSync.reopenHead")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <ProjectStatusMapRow
              key={row.columnId}
              row={row}
              postStatuses={postStatuses}
              ticketStatuses={ticketStatuses}
              disabled={disabled}
              onChange={(patch) => onChangeRow(index, patch)}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
