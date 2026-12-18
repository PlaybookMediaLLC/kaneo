import { useTranslation } from "react-i18next";
import {
  Checkbox,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TableCell,
  TableHead,
  TableRow,
} from "../../ui/upstream";

export type StatusSyncDirection =
  | "task_to_quills"
  | "quills_to_task"
  | "both"
  | "none";
export type MultiTaskPolicy = "all_final" | "any_final";

export interface StatusMapRowValue {
  columnId: string;
  columnName: string;
  postStatusId: string;
  ticketStatusId: string;
  syncDirection: StatusSyncDirection;
  multiTaskPolicy: MultiTaskPolicy;
  reopenOnRegress: boolean;
}

export interface ProjectStatusMapRowProps {
  row: StatusMapRowValue;
  postStatuses: readonly { id: string; name: string }[];
  ticketStatuses: readonly { id: string; name: string }[];
  disabled?: boolean;
  onChange: (patch: Partial<StatusMapRowValue>) => void;
}

const UNMAPPED = "__none__";
const DIRECTION_KEYS: ReadonlyArray<readonly [StatusSyncDirection, string]> = [
  ["task_to_quills", "settings-product.statusSync.directions.task_to_quills"],
  ["quills_to_task", "settings-product.statusSync.directions.quills_to_task"],
  ["both", "settings-product.statusSync.directions.both"],
  ["none", "settings-product.statusSync.directions.none"],
];
const POLICY_KEYS: ReadonlyArray<readonly [MultiTaskPolicy, string]> = [
  ["all_final", "settings-product.statusSync.policies.all_final"],
  ["any_final", "settings-product.statusSync.policies.any_final"],
];
const td = "border-b border-border/60 px-2 py-2 align-middle";

function SelectCell(props: {
  value: string;
  ariaLabel: string;
  disabled?: boolean;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <TableCell className={td}>
      <Select
        value={props.value}
        items={props.options}
        disabled={props.disabled}
        onValueChange={(v) => v && props.onChange(v)}
      >
        <SelectTrigger size="sm" aria-label={props.ariaLabel}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {props.options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </TableCell>
  );
}

/** Single column row inside the Project Status Map table. */
export function ProjectStatusMapRow({
  row,
  postStatuses,
  ticketStatuses,
  disabled,
  onChange,
}: ProjectStatusMapRowProps) {
  const { t } = useTranslation("quills");
  const unmappedLabel = t("settings-product.statusSync.unmapped");
  const unmap = (v: string) => (v === UNMAPPED ? "" : v);

  return (
    <TableRow>
      <TableHead scope="row" className={`${td} font-medium text-foreground`}>
        {row.columnName}
      </TableHead>
      <SelectCell
        value={row.postStatusId || UNMAPPED}
        ariaLabel={t("settings-product.statusSync.postStatusAria", {
          column: row.columnName,
        })}
        disabled={disabled}
        options={[
          { value: UNMAPPED, label: unmappedLabel },
          ...postStatuses.map((s) => ({ value: s.id, label: s.name })),
        ]}
        onChange={(v) => onChange({ postStatusId: unmap(v) })}
      />
      <SelectCell
        value={row.ticketStatusId || UNMAPPED}
        ariaLabel={t("settings-product.statusSync.ticketStatusAria", {
          column: row.columnName,
        })}
        disabled={disabled}
        options={[
          { value: UNMAPPED, label: unmappedLabel },
          ...ticketStatuses.map((s) => ({ value: s.id, label: s.name })),
        ]}
        onChange={(v) => onChange({ ticketStatusId: unmap(v) })}
      />
      <SelectCell
        value={row.syncDirection}
        ariaLabel={t("settings-product.statusSync.directionAria", {
          column: row.columnName,
        })}
        disabled={disabled}
        options={DIRECTION_KEYS.map(([value, key]) => ({
          value,
          label: t(key),
        }))}
        onChange={(v) => onChange({ syncDirection: v as StatusSyncDirection })}
      />
      <SelectCell
        value={row.multiTaskPolicy}
        ariaLabel={t("settings-product.statusSync.policyAria", {
          column: row.columnName,
        })}
        disabled={disabled}
        options={POLICY_KEYS.map(([value, key]) => ({ value, label: t(key) }))}
        onChange={(v) => onChange({ multiTaskPolicy: v as MultiTaskPolicy })}
      />
      <TableCell className={td}>
        <Checkbox
          checked={row.reopenOnRegress}
          disabled={disabled}
          aria-label={t("settings-product.statusSync.reopenAria", {
            column: row.columnName,
          })}
          onCheckedChange={(checked) =>
            onChange({ reopenOnRegress: Boolean(checked) })
          }
        />
      </TableCell>
    </TableRow>
  );
}
