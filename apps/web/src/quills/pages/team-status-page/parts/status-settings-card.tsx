import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetStatusSettingsResponse } from "../../../api/team/get-status-settings";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
} from "../../../ui/upstream";

type StatusAudience = "public" | "authenticated" | "segments";

export interface StatusSettingsCardProps {
  settings: GetStatusSettingsResponse;
  busy: boolean;
  onSave: (values: {
    enabled: boolean;
    audience: StatusAudience;
    emailsDisabled: boolean;
    pageDescription: string | null;
  }) => Promise<void>;
}

export function StatusSettingsCard({
  settings,
  busy,
  onSave,
}: StatusSettingsCardProps) {
  const { t } = useTranslation("quills");
  const [enabled, setEnabled] = useState(settings.enabled);
  const [audience, setAudience] = useState<StatusAudience>(
    settings.audience as StatusAudience,
  );
  const [emailsDisabled, setEmailsDisabled] = useState(settings.emailsDisabled);
  const [description, setDescription] = useState(
    settings.pageDescription ?? "",
  );
  const audienceItems = [
    {
      value: "public",
      label: t("content-admin.status.settings.audiencePublic"),
    },
    {
      value: "authenticated",
      label: t("content-admin.status.settings.audienceAuth"),
    },
    {
      value: "segments",
      label: t("content-admin.status.settings.audienceSegments"),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("content-admin.status.settings.title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Label htmlFor="st-set-enabled">
            {t("content-admin.status.settings.enabled")}
          </Label>
          <Switch
            id="st-set-enabled"
            checked={enabled}
            onCheckedChange={setEnabled}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="st-set-audience">
            {t("content-admin.status.settings.audience")}
          </Label>
          <Select
            items={audienceItems}
            value={audience}
            onValueChange={(v) =>
              setAudience((v as StatusAudience) ?? "public")
            }
          >
            <SelectTrigger id="st-set-audience">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {audienceItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="st-set-emails">
            {t("content-admin.status.settings.emailsDisabled")}
          </Label>
          <Switch
            id="st-set-emails"
            checked={emailsDisabled}
            onCheckedChange={setEmailsDisabled}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="st-set-desc">
            {t("content-admin.status.settings.description")}
          </Label>
          <Textarea
            id="st-set-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t(
              "content-admin.status.settings.descriptionPlaceholder",
            )}
          />
        </div>
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            loading={busy}
            disabled={busy}
            onClick={() =>
              void onSave({
                enabled,
                audience,
                emailsDisabled,
                pageDescription: description.trim() || null,
              })
            }
          >
            {t("content-admin.common.save")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
