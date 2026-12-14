import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListStatusTemplatesResponse } from "../../../api/team/list-status-templates";
import { Badge, Button } from "../../../ui/upstream";
import {
  INCIDENT_IMPACT_KEYS,
  type IncidentImpactValue,
} from "../status-labels";

type TemplateRow = ListStatusTemplatesResponse["templates"][number];

export interface StatusTemplatesListProps {
  templates: TemplateRow[];
  onDelete: (templateId: string) => Promise<void>;
}

export function StatusTemplatesList({
  templates,
  onDelete,
}: StatusTemplatesListProps) {
  const { t } = useTranslation("quills");
  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {templates.length === 0 ? (
        <li className="p-3 text-xs text-muted-foreground">
          {t("content-admin.status.templates.empty")}
        </li>
      ) : (
        templates.map((tpl) => (
          <li
            key={tpl.id}
            className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-foreground">{tpl.name}</span>
                <Badge variant="secondary" size="sm">
                  {t(INCIDENT_IMPACT_KEYS[tpl.impact as IncidentImpactValue])}
                </Badge>
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {tpl.title}
              </p>
            </div>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label={t("content-admin.common.delete")}
              onClick={() => void onDelete(tpl.id)}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </Button>
          </li>
        ))
      )}
    </ul>
  );
}
