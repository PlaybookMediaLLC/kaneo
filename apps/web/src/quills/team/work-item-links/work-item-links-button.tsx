import { Link2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "../../ui/upstream";
import { WorkItemLinksPanel } from "./work-item-links-panel";

export interface WorkItemLinksButtonProps {
  workspaceId: string;
  nodeType: "post" | "ticket" | "conversation";
  nodeId: string;
}

/** Opens the unified Work Item Links & sync-mode dialog without adding mount-time requests. */
export function WorkItemLinksButton({
  workspaceId,
  nodeType,
  nodeId,
}: WorkItemLinksButtonProps) {
  const { t } = useTranslation("quills");
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button size="xs" variant="ghost" onClick={() => setOpen(true)}>
        <Link2 aria-hidden="true" className="size-3.5" />
        {t("team-post.workLinks.title")}
      </Button>
      {open ? (
        <Dialog
          open
          onOpenChange={(next) => {
            if (!next) setOpen(false);
          }}
        >
          <DialogPopup className="max-w-lg gap-3 p-6">
            <DialogHeader className="p-0">
              <DialogTitle>{t("team-post.workLinks.title")}</DialogTitle>
              <DialogDescription>
                {t("team-post.linkTaskText")}
              </DialogDescription>
            </DialogHeader>
            <WorkItemLinksPanel
              workspaceId={workspaceId}
              nodeType={nodeType}
              nodeId={nodeId}
            />
          </DialogPopup>
        </Dialog>
      ) : null}
    </>
  );
}
