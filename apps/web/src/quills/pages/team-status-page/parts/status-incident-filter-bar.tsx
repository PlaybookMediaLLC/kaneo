import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, ToggleGroup, ToggleGroupItem } from "../../../ui/upstream";

export type IncidentStateFilter = "all" | "active" | "resolved";

export interface StatusIncidentFilterBarProps {
  stateFilter: IncidentStateFilter;
  canCreate: boolean;
  onFilterChange: (next: IncidentStateFilter) => void;
  onCreate: () => void;
}

export function StatusIncidentFilterBar({
  stateFilter,
  canCreate,
  onFilterChange,
  onCreate,
}: StatusIncidentFilterBarProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <ToggleGroup
        value={[stateFilter]}
        onValueChange={(vals) => {
          if (vals[0]) onFilterChange(vals[0] as IncidentStateFilter);
        }}
      >
        <ToggleGroupItem value="all">
          {t("content-admin.status.incidents.filterAll")}
        </ToggleGroupItem>
        <ToggleGroupItem value="active">
          {t("content-admin.status.incidents.filterActive")}
        </ToggleGroupItem>
        <ToggleGroupItem value="resolved">
          {t("content-admin.status.incidents.filterResolved")}
        </ToggleGroupItem>
      </ToggleGroup>
      {canCreate ? (
        <Button type="button" size="sm" onClick={onCreate}>
          <Plus className="size-3.5" aria-hidden="true" />
          {t("content-admin.status.incidents.createButton")}
        </Button>
      ) : null}
    </div>
  );
}
