import { useTranslation } from "react-i18next";
import type { GetEmailAutoAckResponse } from "../../../api/team/get-email-auto-ack";
import { teamHref } from "../../../team/team-href";
import { Input, Label, Switch } from "../../../ui/upstream";
type Delivery = Pick<
  GetEmailAutoAckResponse,
  | "enabled"
  | "onlyOutsideOfficeHours"
  | "cooldownHours"
  | "delaySeconds"
  | "skipIfMedianUnderMinutes"
  | "includeWaitEstimate"
  | "includeKbSuggestions"
>;
export type AckDeliveryFieldsProps = {
  workspaceId: string;
  settings: GetEmailAutoAckResponse;
  value: Delivery;
  edit: (update: Partial<Delivery>) => void;
};
export function AckDeliveryFields({
  workspaceId,
  settings,
  value,
  edit,
}: AckDeliveryFieldsProps) {
  const { t } = useTranslation("quills");
  return (
    <>
      <Label className="flex items-center justify-between gap-2 font-medium">
        {t("settings-conversations.email.autoAck.enable")}
        <Switch
          checked={value.enabled}
          onCheckedChange={(enabled) => edit({ enabled })}
        />
      </Label>
      <p className="text-muted-foreground">
        {t("settings-conversations.general.autoAckText")}
      </p>
      <Label className="flex items-center justify-between gap-2 font-normal">
        {t("settings-conversations.email.autoAck.outside")}
        <Switch
          checked={value.onlyOutsideOfficeHours}
          disabled={
            !settings.officeHoursEnabled && !value.onlyOutsideOfficeHours
          }
          onCheckedChange={(onlyOutsideOfficeHours) =>
            edit({ onlyOutsideOfficeHours })
          }
        />
      </Label>
      {!settings.officeHoursEnabled && (
        <a
          href={teamHref(workspaceId, "/settings/conversations/general")}
          className="text-muted-foreground underline"
        >
          {t("settings-conversations.email.autoAck.hours")}
        </a>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <Label className="grid gap-1 font-normal">
          {t("settings-conversations.email.autoAck.cooldown")}
          <Input
            required
            type="number"
            min={1}
            max={168}
            value={value.cooldownHours || ""}
            onChange={(event) =>
              edit({ cooldownHours: Number(event.target.value) })
            }
          />
        </Label>
        <Label className="grid gap-1 font-normal">
          {t("settings-conversations.email.autoAck.delay")}
          <Input
            required
            type="number"
            min={0}
            max={600}
            value={value.delaySeconds}
            onChange={(event) =>
              edit({ delaySeconds: Number(event.target.value) })
            }
          />
        </Label>
        <Label className="grid gap-1 font-normal">
          {t("settings-conversations.email.autoAck.median")}
          <Input
            required
            type="number"
            min={0}
            max={60}
            value={value.skipIfMedianUnderMinutes}
            onChange={(event) =>
              edit({ skipIfMedianUnderMinutes: Number(event.target.value) })
            }
          />
        </Label>
      </div>
      <Label className="flex items-center justify-between font-normal">
        {t("settings-conversations.email.autoAck.estimate")}
        <Switch
          checked={value.includeWaitEstimate}
          onCheckedChange={(includeWaitEstimate) =>
            edit({ includeWaitEstimate })
          }
        />
      </Label>
      <Label className="flex items-center justify-between font-normal">
        {t("settings-conversations.email.autoAck.suggest")}
        <Switch
          checked={value.includeKbSuggestions}
          onCheckedChange={(includeKbSuggestions) =>
            edit({ includeKbSuggestions })
          }
        />
      </Label>
    </>
  );
}
