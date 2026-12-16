import { Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SettingsCard, SettingsEmpty } from "../../../ui/upstream";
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
        <div className="overflow-x-auto">
          <table
            className="w-full min-w-136 table-fixed text-start text-sm"
            aria-label={t("support-ops.macros.title")}
          >
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="w-2/5 px-3 py-2 text-start">
                  {t("support-ops.macros.nameLabel")}
                </th>
                <th scope="col" className="w-36 px-2 py-2 text-start">
                  {t("support-ops.macros.scopeLabel")}
                </th>
                <th scope="col" className="px-2 py-2 text-start">
                  {t("support-ops.macros.actionsTitle")}
                </th>
                {row.canManage ? (
                  <th scope="col" className="w-12">
                    <span className="sr-only">
                      {t("support-ops.macros.editMacro")}
                    </span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {macros.map((macro) => (
                <MacroListRow key={macro.id} macro={macro} {...row} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SettingsCard>
  );
}
