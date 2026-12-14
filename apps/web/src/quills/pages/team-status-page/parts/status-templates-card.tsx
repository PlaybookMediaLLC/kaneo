import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListStatusTemplatesResponse } from "../../../api/team/list-status-templates";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../../../ui/upstream";
import {
  INCIDENT_IMPACT_KEYS,
  INCIDENT_IMPACTS,
  type IncidentImpactValue,
} from "../status-labels";

type TemplateRow = ListStatusTemplatesResponse["templates"][number];

export interface StatusTemplatesCardProps {
  templates: TemplateRow[];
  busy: boolean;
  onCreate: (input: {
    name: string;
    title: string;
    body: string;
    impact: IncidentImpactValue;
  }) => Promise<void>;
  onDelete: (templateId: string) => Promise<void>;
}

const IMPACTS: IncidentImpactValue[] = [...INCIDENT_IMPACTS, "maintenance"];

function StatusTemplatesList({
  templates,
  onDelete,
}: {
  templates: TemplateRow[];
  onDelete: (templateId: string) => Promise<void>;
}) {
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

export function StatusTemplatesCard({
  templates,
  busy,
  onCreate,
  onDelete,
}: StatusTemplatesCardProps) {
  const { t } = useTranslation("quills");
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [impact, setImpact] = useState<IncidentImpactValue>("minor");
  const impactItems = IMPACTS.map((lvl) => ({
    value: lvl,
    label: t(INCIDENT_IMPACT_KEYS[lvl]),
  }));

  const handleCreate = async () => {
    if (!name.trim() || !title.trim() || !body.trim()) return;
    await onCreate({
      name: name.trim(),
      title: title.trim(),
      body: body.trim(),
      impact,
    });
    setName("");
    setTitle("");
    setBody("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("content-admin.status.templates.title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid gap-2 sm:grid-cols-3">
          <Input
            aria-label={t("content-admin.status.templates.nameLabel")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("content-admin.status.templates.namePlaceholder")}
          />
          <Input
            aria-label={t("content-admin.status.templates.titleLabel")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("content-admin.status.templates.titlePlaceholder")}
          />
          <Select
            items={impactItems}
            value={impact}
            onValueChange={(v) =>
              setImpact((v as IncidentImpactValue) ?? "minor")
            }
          >
            <SelectTrigger
              aria-label={t("content-admin.status.templates.impactLabel")}
            >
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
        <div className="flex items-end gap-2">
          <Textarea
            aria-label={t("content-admin.status.templates.bodyLabel")}
            rows={2}
            className="flex-1"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t("content-admin.status.templates.bodyPlaceholder")}
          />
          <Button
            type="button"
            size="sm"
            disabled={!name.trim() || !title.trim() || !body.trim() || busy}
            loading={busy}
            onClick={() => void handleCreate()}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {t("content-admin.common.add")}
          </Button>
        </div>
        <StatusTemplatesList templates={templates} onDelete={onDelete} />
      </CardContent>
    </Card>
  );
}
