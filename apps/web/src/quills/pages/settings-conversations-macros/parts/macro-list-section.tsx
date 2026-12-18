import { Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  SettingsCard,
  SettingsEmpty,
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../ui/upstream";
import type { Macro } from "../macro-types";
import { MacroListRow, type MacroListRowProps } from "./macro-list-row";

export interface MacroListSectionProps extends Omit<
  MacroListRowProps,
  "macro"
> {
  macros: readonly Macro[];
  isFiltered: boolean;
}

export function MacroListSection({
  macros,
  isFiltered,
  ...row
}: MacroListSectionProps) {
  const { t } = useTranslation("quills");
  return (
    <SettingsCard>
      {macros.length === 0 ? (
        <SettingsEmpty
          icon={<Zap />}
          title={t(
            isFiltered
              ? "support-ops.macros.filteredEmptyTitle"
              : "support-ops.macros.emptyTitle",
          )}
          description={t(
            isFiltered
              ? "support-ops.macros.filteredEmptyDescription"
              : "support-ops.macros.emptyDescription",
          )}
        />
      ) : (
        <Table
          className="min-w-136 table-fixed text-start"
          aria-label={t("support-ops.macros.title")}
        >
          <TableHeader className="text-xs text-muted-foreground">
            <TableRow>
              <TableHead
                scope="col"
                className="h-auto w-2/5 px-3 py-2 text-start"
              >
                {t("support-ops.macros.nameLabel")}
              </TableHead>
              <TableHead
                scope="col"
                className="h-auto w-36 px-2 py-2 text-start"
              >
                {t("support-ops.macros.scopeLabel")}
              </TableHead>
              <TableHead scope="col" className="h-auto px-2 py-2 text-start">
                {t("support-ops.macros.actionsTitle")}
              </TableHead>
              {row.canManage ? (
                <TableHead scope="col" className="h-auto w-12">
                  <span className="sr-only">
                    {t("support-ops.macros.editMacro")}
                  </span>
                </TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {macros.map((macro) => (
              <MacroListRow key={macro.id} macro={macro} {...row} />
            ))}
          </TableBody>
        </Table>
      )}
    </SettingsCard>
  );
}
