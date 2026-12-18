import { useTranslation } from "react-i18next";
import { z } from "zod";
import { PortalForm } from "../../../ui/portal-form";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "../../../ui/upstream";
import {
  mailboxSettingsDefaults,
  useSaveMailboxSettings,
} from "../use-mailbox-settings-form";
import type { MailboxItem } from "./mailbox-row";
import { MailboxSettingsFields } from "./mailbox-settings-fields";

export interface MailboxSettingsDialogProps {
  workspaceId: string;
  mailbox: MailboxItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const schema = z.object({
  stallMinutes: z.string(),
  noInboundMinutes: z.string(),
  respectOfficeHours: z.boolean(),
  aliasesText: z.string(),
});

/** Health diagnostics + stall/no-inbound alert thresholds & aliases configuration for a connected mailbox (#301). */
export function MailboxSettingsDialog({
  workspaceId,
  mailbox,
  open,
  onOpenChange,
}: MailboxSettingsDialogProps) {
  const { t } = useTranslation("quills");
  const onSubmit = useSaveMailboxSettings(workspaceId, mailbox.id, () =>
    onOpenChange(false),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>
            {t("settings-conversations.email.mailboxes.settingsTitle", {
              email: mailbox.emailAddress,
            })}
          </DialogTitle>
          <DialogDescription>
            {t("settings-conversations.email.mailboxes.settingsText")}
          </DialogDescription>
        </DialogHeader>
        <PortalForm
          schema={schema}
          defaultValues={mailboxSettingsDefaults(mailbox)}
          submitKey="core.save"
          className="px-6 pb-6"
          onSubmit={onSubmit}
          footer={() => (
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("core.cancel")}
            </Button>
          )}
        >
          {(form) => <MailboxSettingsFields mailbox={mailbox} form={form} />}
        </PortalForm>
      </DialogPopup>
    </Dialog>
  );
}
