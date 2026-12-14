import { useTranslation } from "react-i18next";
import {
  Checkbox,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";
import {
  COMPONENT_STATUS_KEYS,
  COMPONENT_STATUSES,
  type ComponentStatusValue,
} from "../status-labels";

export interface StatusAffectedPickerProps {
  components: Array<{ id: string; name: string }>;
  selected: Record<string, ComponentStatusValue>;
  onToggle: (componentId: string, checked: boolean) => void;
  onStatusChange: (componentId: string, status: ComponentStatusValue) => void;
}

export function StatusAffectedPicker({
  components,
  selected,
  onToggle,
  onStatusChange,
}: StatusAffectedPickerProps) {
  const { t } = useTranslation("quills");
  const statusItems = COMPONENT_STATUSES.map((value) => ({
    value,
    label: t(COMPONENT_STATUS_KEYS[value]),
  }));

  return (
    <div className="space-y-2">
      <Label>{t("content-admin.status.incidents.affectedLabel")}</Label>
      <div className="flex max-h-36 flex-col gap-2 overflow-y-auto rounded-lg border border-border p-2">
        {components.map((comp) => {
          const active = comp.id in selected;
          return (
            <div
              key={comp.id}
              className="flex items-center justify-between gap-2"
            >
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={active}
                  onCheckedChange={(checked) =>
                    onToggle(comp.id, Boolean(checked))
                  }
                />
                <span>{comp.name}</span>
              </label>
              {active ? (
                <Select
                  items={statusItems}
                  value={selected[comp.id]}
                  onValueChange={(v) =>
                    onStatusChange(
                      comp.id,
                      (v as ComponentStatusValue) ?? "degraded_performance",
                    )
                  }
                >
                  <SelectTrigger
                    className="w-44"
                    size="sm"
                    aria-label={t(
                      "content-admin.status.incidents.affectedStatusFor",
                      { name: comp.name },
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statusItems.map((cs) => (
                      <SelectItem key={cs.value} value={cs.value}>
                        {cs.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
