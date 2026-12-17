import {
  Archive,
  ArchiveRestore,
  ShieldAlert,
  ShieldCheck,
  AlarmClock,
  AlarmClockOff,
  CheckCircle2,
  Inbox,
  MailOpen,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { MenuItem } from "../../../ui/upstream";
import type { ConversationMenuProps } from "./conversation-menu";
export type ConversationMailboxItemsProps = ConversationMenuProps;
export function ConversationMailboxItems(props: ConversationMailboxItemsProps) {
  const { t } = useTranslation("quills");
  return (
    <>
      {props.onMarkUnread ? (
        <MenuItem onClick={props.onMarkUnread}>
          <MailOpen aria-hidden="true" />
          {t("team-conversations.mailbox.markUnread")}
        </MenuItem>
      ) : null}
      {props.onMoveInbox ? (
        <MenuItem onClick={props.onMoveInbox}>
          <Inbox aria-hidden="true" />
          {t("team-conversations.mailbox.moveInbox")}
        </MenuItem>
      ) : null}
      {props.status === "open" && props.onOfferSolution ? (
        <MenuItem onClick={props.onOfferSolution}>
          <CheckCircle2 aria-hidden="true" />
          {t("team-conversations.offerSolution")}
        </MenuItem>
      ) : null}
      {props.status === "open" ? (
        <MenuItem onClick={props.onSnooze}>
          <AlarmClock aria-hidden="true" />
          {t("team-conversations.snooze")}
        </MenuItem>
      ) : null}
      {props.status === "snoozed" ? (
        <MenuItem onClick={props.onUnsnooze}>
          <AlarmClockOff aria-hidden="true" />
          {t("team-conversations.unsnooze")}
        </MenuItem>
      ) : null}
      {renderArchiveAndSpam(props, t)}
    </>
  );
}

function renderArchiveAndSpam(
  props: ConversationMailboxItemsProps,
  t: (key: string) => string,
) {
  const SpamIcon = props.spam ? ShieldCheck : ShieldAlert;
  const ArchiveIcon = props.archived ? ArchiveRestore : Archive;
  return (
    <>
      <MenuItem onClick={props.spam ? props.onNotSpam : props.onSpam}>
        <SpamIcon aria-hidden="true" />
        {props.spam
          ? t("team-conversations.notSpam")
          : t("team-conversations.markSpam")}
      </MenuItem>
      <MenuItem onClick={props.archived ? props.onUnarchive : props.onArchive}>
        <ArchiveIcon aria-hidden="true" />
        {props.archived
          ? t("team-conversations.unarchive")
          : t("team-conversations.archive")}
      </MenuItem>
    </>
  );
}
