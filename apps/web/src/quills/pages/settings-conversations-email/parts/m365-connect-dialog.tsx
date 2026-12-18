import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  Input,
  Label,
} from "../../../ui/upstream";

interface M365ConnectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading: boolean;
  onConnect: (opts: { tenantId: string; mailboxPath: string }) => void;
}

export function M365ConnectDialog({
  open,
  onOpenChange,
  loading,
  onConnect,
}: M365ConnectDialogProps) {
  const { t } = useTranslation("quills");
  const [tenantId, setTenantId] = useState("");
  const [mailboxPath, setMailboxPath] = useState("");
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
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onConnect({ tenantId, mailboxPath });
          }}
          className="space-y-4 px-6 pb-6"
        >
          <div className="grid gap-1.5">
            <Label htmlFor={tenantInputId}>
              {t("settings-conversations.email.mailboxes.m365Tenant")}
            </Label>
            <Input
              id={tenantInputId}
              placeholder="common"
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={pathInputId}>
              {t("settings-conversations.email.mailboxes.m365MailboxPath")}
            </Label>
            <Input
              id={pathInputId}
              placeholder="/me or /users/support@contoso.com"
              value={mailboxPath}
              onChange={(e) => setMailboxPath(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("core.cancel")}
            </Button>
            <Button type="submit" loading={loading}>
              {t("settings-conversations.email.mailboxes.connectM365")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
