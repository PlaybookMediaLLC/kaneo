import { ConversationMailboxItems } from "./conversation-mailbox-items";
import {
  Ban,
  CircleSlash,
  EllipsisVertical,
  Copy,
  FileDown,
  FileText,
  Play,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useKeyShortcuts } from "../../../ui/inbox/use-key-shortcuts";
import {
  useTranscriptActions,
  type TranscriptSource,
} from "../use-transcript-actions";
import { RunRulePalette } from "./run-rule-palette";
import { IconButton } from "../../../ui/inbox/icon-button";
import {
  Menu,
  MenuItem,
  MenuGroup,
  MenuGroupLabel,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "../../../ui/upstream";
import type { ConversationStatus } from "../../team-conversations/conversation-list";

export interface ConversationMenuProps {
  ruleConversationId?: string;
  transcriptSource?: TranscriptSource;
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
) {
  return (
    <>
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
  const [open, setOpen] = useState(false);
  const { actions, isPending } = useTranscriptActions(props.transcriptSource);
  const runRule = () => setOpen(true);
  const runnableId = props.disabled ? undefined : props.ruleConversationId;
  useKeyShortcuts({ "shift+r": runRule }, Boolean(runnableId) && !open);
  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <IconButton
              disabled={props.disabled && !actions.length}
              label={t("team-conversations.more")}
            />
          }
        >
          <EllipsisVertical aria-hidden="true" />
        </MenuTrigger>
        <MenuPopup align="end">
          {!props.disabled && (
            <>
              {props.ruleConversationId && (
                <MenuItem onClick={runRule}>
                  <Play aria-hidden="true" />
                  {t("automation.runRule")}
                  <kbd className="ms-auto text-xs">
                    {t("automation.runKey")}
                  </kbd>
                </MenuItem>
              )}
              <ConversationMailboxItems {...props} />
              {renderBlockMenuItems(props, t)}
            </>
          )}
          {actions.length > 0 && (
            <MenuGroup>
              {!props.disabled && <MenuSeparator />}
              <MenuGroupLabel>
                {t("team-conversations.transcript.notes")}
              </MenuGroupLabel>
              {actions.map((action) => {
                const Icon =
                  action.value === "export-pdf"
                    ? FileDown
                    : action.value === "copy-markdown"
                      ? Copy
                      : FileText;
                return (
                  <MenuItem
                    key={action.value}
                    disabled={isPending}
                    onClick={action.onRun}
                  >
                    <Icon aria-hidden="true" />
                    {action.label}
                  </MenuItem>
                );
              })}
            </MenuGroup>
          )}
        </MenuPopup>
      </Menu>
      {open && props.ruleConversationId && (
        <RunRulePalette
          conversationId={props.ruleConversationId}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
