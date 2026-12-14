import { useTranslation } from "react-i18next";
import type { ListStatusTemplatesResponse } from "../../../api/team/list-status-templates";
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

type TemplateItem = ListStatusTemplatesResponse["templates"][number];

export const NO_TEMPLATE = "__none__";

export function IncidentKindTemplateRow({
  kind,
  templateId,
  templates,
  onKindChange,
  onTemplateChange,
}: {
  kind: "incident" | "maintenance";
  templateId: string;
  templates: TemplateItem[];
  onKindChange: (kind: "incident" | "maintenance") => void;
  onTemplateChange: (templateId: string) => void;
}) {
  const { t } = useTranslation("quills");
  const kindItems = [
    {
      value: "incident",
      label: t("content-admin.status.incidents.kindIncident"),
    },
    {
      value: "maintenance",
      label: t("content-admin.status.incidents.kindMaintenance"),
    },
  ];
  const templateItems = [
    {
      value: NO_TEMPLATE,
      label: t("content-admin.status.incidents.noTemplate"),
    },
    ...templates.map((tpl) => ({ value: tpl.id, label: tpl.name })),
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor="st-inc-kind">
          {t("content-admin.status.incidents.kindLabel")}
        </Label>
        <Select
          items={kindItems}
          value={kind}
          onValueChange={(v) =>
            onKindChange(v === "maintenance" ? "maintenance" : "incident")
          }
        >
          <SelectTrigger id="st-inc-kind">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {kindItems.map((k) => (
              <SelectItem key={k.value} value={k.value}>
                {k.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="st-inc-tpl">
          {t("content-admin.status.incidents.templateLabel")}
        </Label>
        <Select
          items={templateItems}
          value={templateId}
          onValueChange={(v) => onTemplateChange(v ?? NO_TEMPLATE)}
        >
          <SelectTrigger id="st-inc-tpl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {templateItems.map((tpl) => (
              <SelectItem key={tpl.value} value={tpl.value}>
                {tpl.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export function IncidentStatusImpactRow({
  kind,
  status,
  impact,
  startAt,
  endAt,
  onStatusChange,
  onImpactChange,
  onStartAtChange,
  onEndAtChange,
}: {
  kind: "incident" | "maintenance";
  status: IncidentLifecycleValue;
  impact: IncidentImpactValue;
  startAt: string;
  endAt: string;
  onStatusChange: (status: IncidentLifecycleValue) => void;
  onImpactChange: (impact: IncidentImpactValue) => void;
  onStartAtChange: (value: string) => void;
  onEndAtChange: (value: string) => void;
}) {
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
