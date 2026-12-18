import { ConversationMailboxItems } from "./conversation-mailbox-items";
import { BlockMenuItem } from "./block-menu-item";
import {
  Ban,
  EllipsisVertical,
  Copy,
  FileDown,
  FileText,
  Play,
} from "lucide-react";
import { BlockDomainDialog } from "../../team-conversations/block-domain-dialog";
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
  domain?: string;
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
  onBlockDomain: () => void,
) {
  return (
    <>
      {props.domain && (
        <MenuItem variant="destructive" onClick={onBlockDomain}>
          <Ban aria-hidden />
          {t("settings-conversations.moderation.blockDomain")}
        </MenuItem>
      )}
      <BlockMenuItem
        blocked={props.blocked}
        label={
          props.blocked
            ? t("team-conversations.unblock")
            : t("team-conversations.block")
        }
        block={props.onBlock}
        unblock={props.onUnblock}
      />
      <BlockMenuItem
        blocked={props.ipBlocked}
        label={
          props.ipBlocked
            ? t("team-conversations.unblockIp")
            : t("team-conversations.blockIp")
        }
        block={props.onBlockIp}
        unblock={props.onUnblockIp}
      />
    </>
  );
}

/**
 * The kebab menu of the conversation header: offer solution, snooze or unsnooze, spam, archive and blocking.
 * Archive is apart from the status: it only takes the conversation out of the inbox lists.
 */
export function ConversationMenu(props: ConversationMenuProps) {
  const { t } = useTranslation("quills");
  const { actions, isPending } = useTranscriptActions(props.transcriptSource);
  const [rule, setRule] = useState<string>();
  const [block, setBlock] = useState<string>();
  const runRule = () => setRule(props.ruleConversationId);
  const runnableId = props.disabled ? undefined : props.ruleConversationId;
  useKeyShortcuts({ "shift+r": runRule }, Boolean(runnableId) && !rule, {
    "shift+r": "team-conversations.keys.rule",
  });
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
              {renderBlockMenuItems(props, t, () => setBlock(props.domain))}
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
