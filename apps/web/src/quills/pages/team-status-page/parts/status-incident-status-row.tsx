import { useTranslation } from "react-i18next";
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";
import {
  INCIDENT_IMPACT_KEYS,
  INCIDENT_IMPACTS,
  INCIDENT_LIFECYCLE_KEYS,
  INCIDENT_STATUSES,
  MAINTENANCE_STATUSES,
  type IncidentImpactValue,
  type IncidentLifecycleValue,
} from "../status-labels";

export interface StatusIncidentStatusRowProps {
  kind: "incident" | "maintenance";
  status: IncidentLifecycleValue;
  impact: IncidentImpactValue;
  startAt: string;
  endAt: string;
  onStatusChange: (status: IncidentLifecycleValue) => void;
  onImpactChange: (impact: IncidentImpactValue) => void;
  onStartAtChange: (value: string) => void;
  onEndAtChange: (value: string) => void;
}

export function StatusIncidentStatusRow({
  kind,
  status,
  impact,
  startAt,
  endAt,
  onStatusChange,
  onImpactChange,
  onStartAtChange,
  onEndAtChange,
}: StatusIncidentStatusRowProps) {
  const { t } = useTranslation("quills");
  const statusOptions =
    kind === "maintenance" ? MAINTENANCE_STATUSES : INCIDENT_STATUSES;
  const statusItems = statusOptions.map((s) => ({
    value: s,
    label: t(INCIDENT_LIFECYCLE_KEYS[s]),
  }));
  const impactItems = INCIDENT_IMPACTS.map((lvl) => ({
    value: lvl,
    label: t(INCIDENT_IMPACT_KEYS[lvl]),
  }));

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor="st-inc-status">
          {t("content-admin.status.incidents.statusLabel")}
        </Label>
        <Select
          items={statusItems}
          value={status}
          onValueChange={(v) =>
            onStatusChange((v as IncidentLifecycleValue) ?? statusOptions[0])
          }
        >
          <SelectTrigger id="st-inc-status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statusItems.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {kind === "incident" ? (
        <div className="space-y-1">
          <Label htmlFor="st-inc-impact">
            {t("content-admin.status.incidents.impactLabel")}
          </Label>
          <Select
            items={impactItems}
            value={impact}
            onValueChange={(v) =>
              onImpactChange((v as IncidentImpactValue) ?? "minor")
            }
          >
            <SelectTrigger id="st-inc-impact">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {impactItems.map((lvl) => (
                <SelectItem key={lvl.value} value={lvl.value}>
                  {lvl.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Input
            aria-label={t("content-admin.status.incidents.scheduledStart")}
            type="datetime-local"
            value={startAt}
            onChange={(e) => onStartAtChange(e.target.value)}
          />
          <Input
            aria-label={t("content-admin.status.incidents.scheduledEnd")}
            type="datetime-local"
            value={endAt}
            onChange={(e) => onEndAtChange(e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
