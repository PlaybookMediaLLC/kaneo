import { useId } from "react";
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
  Input,
  Label,
} from "../../../ui/upstream";

export interface M365ConnectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading: boolean;
  onConnect: (opts: {
    tenantId: string;
    mailboxPath: string;
  }) => Promise<void> | void;
}

const schema = z.object({
  tenantId: z.string(),
  mailboxPath: z.string(),
});

export function M365ConnectDialog({
  open,
  onOpenChange,
  loading,
  onConnect,
}: M365ConnectDialogProps) {
  const { t } = useTranslation("quills");
  const tenantInputId = useId();
  const pathInputId = useId();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>
            {t("settings-conversations.email.mailboxes.m365Dialog")}
          </DialogTitle>
          <DialogDescription>
            {t("settings-conversations.email.mailboxes.m365DialogText")}
          </DialogDescription>
        </DialogHeader>
        <PortalForm
          schema={schema}
          defaultValues={{ tenantId: "", mailboxPath: "" }}
          submitKey="settings-conversations.email.mailboxes.connectM365"
          className="px-6 pb-6"
          disabled={loading}
          onSubmit={async (values) => {
            await onConnect(values);
          }}
          footer={() => (
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={() => onOpenChange(false)}
            >
              {t("core.cancel")}
            </Button>
          )}
        >
          {(form) => (
            <div className="space-y-4">
              <div className="grid gap-1.5">
                <Label htmlFor={tenantInputId}>
                  {t("settings-conversations.email.mailboxes.m365Tenant")}
                </Label>
                <Input
                  id={tenantInputId}
                  placeholder={t(
                    "settings-conversations.email.mailboxes.m365TenantPlaceholder",
                  )}
                  {...form.register("tenantId")}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={pathInputId}>
                  {t("settings-conversations.email.mailboxes.m365MailboxPath")}
                </Label>
                <Input
                  id={pathInputId}
                  placeholder={t(
                    "settings-conversations.email.mailboxes.m365PathPlaceholder",
                  )}
                  {...form.register("mailboxPath")}
                />
              </div>
            </div>
          )}
        </PortalForm>
      </DialogPopup>
    </Dialog>
  );
}
