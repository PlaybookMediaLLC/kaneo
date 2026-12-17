import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { Button } from "../../ui/upstream";
import { BlockDomainDialog } from "./block-domain-dialog";

export type SpamDomainActionProps = { domain: string };
export function SpamDomainAction({ domain }: SpamDomainActionProps) {
  const { t } = useTranslation("quills");
  const { permissions } = useTeamRuntime();
  const [open, setOpen] = useState(false);
  if (!permissions.manageSettings) return null;
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        {t("settings-conversations.moderation.blockTitle", { domain })}
      </Button>
      {open && (
        <BlockDomainDialog domain={domain} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
