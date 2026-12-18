import { useId } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Input, Label, Switch } from "../../../ui/upstream";
import type { MailboxSettingsValues } from "../use-mailbox-settings-form";
import { MailboxHealthSummary } from "./mailbox-health-summary";
import type { MailboxItem } from "./mailbox-row";

export interface MailboxSettingsFieldsProps {
  mailbox: MailboxItem;
  form: UseFormReturn<MailboxSettingsValues>;
}

/** Form body for mailbox health diagnostics, alert thresholds, and aliases. */
export function MailboxSettingsFields({
  mailbox,
  form,
}: MailboxSettingsFieldsProps) {
  const { t } = useTranslation("quills");
  const stallId = useId();
  const noInboundId = useId();
  const aliasesId = useId();

  return (
    <div className="space-y-4">
      <MailboxHealthSummary mailbox={mailbox} />
      <div className="grid gap-1.5">
        <Label htmlFor={stallId}>
          {t("settings-conversations.email.mailboxes.stallAlertLabel")}
        </Label>
        <Input
          id={stallId}
          type="number"
          min={15}
          max={10080}
          placeholder={t(
            "settings-conversations.email.mailboxes.stallPlaceholder",
          )}
          {...form.register("stallMinutes")}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={noInboundId}>
          {t("settings-conversations.email.mailboxes.noInboundAlertLabel")}
        </Label>
        <Input
          id={noInboundId}
          type="number"
          min={30}
          max={10080}
          placeholder={t(
            "settings-conversations.email.mailboxes.disabledPlaceholder",
          )}
          {...form.register("noInboundMinutes")}
        />
      </div>
      <Controller
        control={form.control}
        name="respectOfficeHours"
        render={({ field }) => (
          <Label className="gap-2 text-xs font-normal text-muted-foreground">
            <Switch checked={field.value} onCheckedChange={field.onChange} />
            {t("settings-conversations.email.mailboxes.respectOfficeHours")}
          </Label>
        )}
      />
      <div className="grid gap-1.5">
        <Label htmlFor={aliasesId}>
          {t("settings-conversations.email.mailboxes.aliasesLabel")}
        </Label>
        <Input
          id={aliasesId}
          type="text"
          placeholder={t(
            "settings-conversations.email.mailboxes.aliasesPlaceholder",
          )}
          {...form.register("aliasesText")}
        />
      </div>
    </div>
  );
}
