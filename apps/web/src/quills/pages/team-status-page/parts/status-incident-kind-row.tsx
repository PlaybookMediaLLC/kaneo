import { useTranslation } from "react-i18next";
import type { ListStatusTemplatesResponse } from "../../../api/team/list-status-templates";
import {
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";
import { NO_TEMPLATE } from "../status-labels";

type TemplateItem = ListStatusTemplatesResponse["templates"][number];

export interface StatusIncidentKindRowProps {
  kind: "incident" | "maintenance";
  templateId: string;
  templates: TemplateItem[];
  onKindChange: (kind: "incident" | "maintenance") => void;
  onTemplateChange: (templateId: string) => void;
}

export function StatusIncidentKindRow({
  kind,
  templateId,
  templates,
  onKindChange,
  onTemplateChange,
}: StatusIncidentKindRowProps) {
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
