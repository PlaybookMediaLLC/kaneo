import { Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SettingsCard, SettingsEmpty } from "../../../ui/upstream";
import type { Macro } from "../macro-types";
import { MacroListRow } from "./macro-list-row";

export interface MacroListSectionProps {
  macros: readonly Macro[];
  isFiltered: boolean;
  canManage: boolean;
  onEdit: (macro: Macro) => void;
  onDelete: (macro: Macro) => void;
}

export function MacroListSection({
  macros,
  isFiltered,
  canManage,
  onEdit,
  onDelete,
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
        macros.map((macro) => (
          <MacroListRow
            key={macro.id}
            macro={macro}
            canManage={canManage}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))
      )}
    </SettingsCard>
  );
}
