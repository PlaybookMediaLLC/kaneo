import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogPanel,
  DialogTitle,
  Button,
} from "../../ui/upstream";
import { plainText } from "../../core/plain-text";
import type { Conversation } from "../team-conversations/conversation-list";
export function Peek({
  item,
  close,
  open,
}: {
  item: Conversation;
  close: () => void;
  open: () => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <Dialog
      open
      onOpenChange={(visible) => {
        if (!visible) close();
      }}
    >
      <DialogPopup instant>
        <DialogHeader>
          <DialogTitle>
            {item.subject ||
              item.visitorName ||
              t("team-conversations.unknown")}
          </DialogTitle>
        </DialogHeader>
        <DialogPanel className="grid gap-4">
          <p className="text-sm text-muted-foreground">
            {item.visitorName || item.visitorEmail}
          </p>
          <p className="whitespace-pre-wrap break-words text-sm">
            {plainText(item.lastMessagePreview ?? "")}
          </p>
          <Button onClick={open}>{t("team-conversations.keys.open")}</Button>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
