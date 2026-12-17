import {
  AlarmClock,
  AlarmClockOff,
  Archive,
  ArchiveRestore,
  Ban,
  CheckCircle2,
  CircleSlash,
  EllipsisVertical,
  Inbox,
  MailOpen,
  Play,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { BlockDomainDialog } from "../../team-conversations/block-domain-dialog";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useKeyShortcuts } from "../../../ui/inbox/use-key-shortcuts";
import { RunRulePalette } from "./run-rule-palette";
import { IconButton } from "../../../ui/inbox/icon-button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "../../../ui/upstream";
import type { ConversationStatus } from "../../team-conversations/conversation-list";

export interface ConversationMenuProps {
  domain?: string;
  ruleConversationId?: string;
  status: ConversationStatus;
  /** Ended as spam. */
  spam: boolean;
  archived: boolean;
  /** Whether the sender is blocked; null when the sender has no customer profile. */
  blocked: boolean | null;
  /** Whether the sender's address is blocked; null when no address was recorded. */
  ipBlocked?: boolean | null;
  disabled?: boolean;
  onOfferSolution?: () => void;
  onMarkUnread?: () => void;
  onMoveInbox?: () => void;
  onSnooze: () => void;
  /** Reopens a snoozed conversation. */
  onUnsnooze: () => void;
  onSpam: () => void;
  onNotSpam: () => void;
  onArchive: () => void;
  onUnarchive: () => void;
  onBlock: () => void;
  onUnblock: () => void;
  onBlockIp?: () => void;
  onUnblockIp?: () => void;
}

function renderBlockMenuItems(
  props: ConversationMenuProps,
  t: (k: string) => string,
  onBlockDomain: () => void,
) {
  return (
    <>
      {props.domain && (
        <MenuItem variant="destructive" onClick={onBlockDomain}>
          <Ban aria-hidden="true" />
          {t("settings-conversations.moderation.blockDomain")}
        </MenuItem>
      )}
      {props.blocked === null ? null : (
        <>
          <MenuSeparator />
          {props.blocked ? (
            <MenuItem onClick={props.onUnblock}>
              <CircleSlash aria-hidden="true" />
              {t("team-conversations.unblock")}
            </MenuItem>
          ) : (
            <MenuItem variant="destructive" onClick={props.onBlock}>
              <Ban aria-hidden="true" />
              {t("team-conversations.block")}
            </MenuItem>
          )}
        </>
      )}
      {props.ipBlocked === null || props.ipBlocked === undefined ? null : (
        <>
          <MenuSeparator />
          {props.ipBlocked ? (
            <MenuItem onClick={props.onUnblockIp}>
              <CircleSlash aria-hidden="true" />
              {t("team-conversations.unblockIp")}
            </MenuItem>
          ) : (
            <MenuItem variant="destructive" onClick={props.onBlockIp}>
              <Ban aria-hidden="true" />
              {t("team-conversations.blockIp")}
            </MenuItem>
          )}
        </>
      )}
    </>
  );
}

/**
 * The kebab menu of the conversation header: offer solution, snooze or unsnooze, spam, archive and blocking.
 * Archive is apart from the status: it only takes the conversation out of the inbox lists.
 */
export function ConversationMenu(props: ConversationMenuProps) {
  const { t } = useTranslation("quills");
  const [rule, setRule] = useState<string>();
  const [block, setBlock] = useState<string>();
  const SpamIcon = props.spam ? ShieldCheck : ShieldAlert;
  const ArchiveIcon = props.archived ? ArchiveRestore : Archive;
  const runRule = () => setRule(props.ruleConversationId);
  const runnableId = props.ruleConversationId;
  useKeyShortcuts(
    { "shift+r": runRule },
    Boolean(runnableId) && !rule && !props.disabled,
  );
  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <IconButton
              disabled={props.disabled}
              label={t("team-conversations.more")}
            />
          }
        >
          <EllipsisVertical aria-hidden="true" />
        </MenuTrigger>
        <MenuPopup align="end">
          {props.ruleConversationId && (
            <MenuItem onClick={runRule}>
              <Play aria-hidden="true" />
              {t("automation.runRule")}
              <kbd className="ms-auto text-xs">{t("automation.runKey")}</kbd>
            </MenuItem>
          )}
          {renderMailboxItems(props, t)}
          <MenuItem onClick={props.spam ? props.onNotSpam : props.onSpam}>
            <SpamIcon aria-hidden="true" />
            {props.spam
              ? t("team-conversations.notSpam")
              : t("team-conversations.markSpam")}
          </MenuItem>
          <MenuItem
            onClick={props.archived ? props.onUnarchive : props.onArchive}
          >
            <ArchiveIcon aria-hidden="true" />
            {props.archived
              ? t("team-conversations.unarchive")
              : t("team-conversations.archive")}
          </MenuItem>
          {renderBlockMenuItems(props, t, () => setBlock(props.domain))}
        </MenuPopup>
      </Menu>
      {block && (
        <BlockDomainDialog domain={block} onClose={() => setBlock(undefined)} />
      )}
      {rule && (
        <RunRulePalette
          conversationId={rule}
          onClose={() => setRule(undefined)}
        />
      )}
    </>
  );
}

function renderMailboxItems(
  props: ConversationMenuProps,
  t: (key: string) => string,
) {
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
    </>
  );
}
