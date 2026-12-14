import { useTranslation } from "react-i18next";
import { Input, Label, Switch, Textarea } from "../../../ui/upstream";

export interface StatusIncidentTitleFieldsProps {
  title: string;
  body: string;
  notify: boolean;
  onTitleChange: (value: string) => void;
  onBodyChange: (value: string) => void;
  onNotifyChange: (value: boolean) => void;
}

export function StatusIncidentTitleFields({
  title,
  body,
  notify,
  onTitleChange,
  onBodyChange,
  onNotifyChange,
}: StatusIncidentTitleFieldsProps) {
  const { t } = useTranslation("quills");
  return (
    <>
      <div className="space-y-1">
        <Label htmlFor="st-inc-title">
          {t("content-admin.status.incidents.titleLabel")}
        </Label>
        <Input
          id="st-inc-title"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder={t("content-admin.status.incidents.titlePlaceholder")}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="st-inc-body">
          {t("content-admin.status.incidents.messageLabel")}
        </Label>
        <Textarea
          id="st-inc-body"
          rows={3}
          value={body}
          onChange={(e) => onBodyChange(e.target.value)}
          placeholder={t("content-admin.status.incidents.messagePlaceholder")}
        />
      </div>
      <div className="flex items-center justify-between">
        <Label htmlFor="st-inc-notify">
          {t("content-admin.status.incidents.notifyLabel")}
        </Label>
        <Switch
          id="st-inc-notify"
          checked={notify}
          onCheckedChange={onNotifyChange}
        />
      </div>
    </>
  );
}
