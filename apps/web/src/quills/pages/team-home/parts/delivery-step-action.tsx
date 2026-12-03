import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../ui/upstream";
import {
  DeliveryQuickLink,
  type DeliveryQuickLinkProps,
} from "./delivery-quick-link";

export type DeliveryStepActionProps = DeliveryQuickLinkProps;

/** Toggleable action that mounts `DeliveryQuickLink` on demand inside the launch checklist. */
export function DeliveryStepAction({
  workspaceId,
  boards,
  onLinked,
}: DeliveryStepActionProps) {
  const { t } = useTranslation("quills");
  const [open, setOpen] = useState(false);
  if (!boards.length) return null;
  return (
    <div className="mt-1">
      <Button
        type="button"
        size="xs"
        variant="outline"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {t("team.home.start.deliveryLinkAction")}
      </Button>
      {open ? (
        <DeliveryQuickLink
          workspaceId={workspaceId}
          boards={boards}
          onLinked={() => {
            setOpen(false);
            onLinked();
          }}
        />
      ) : null}
    </div>
  );
}
