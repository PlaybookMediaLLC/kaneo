import { useContext } from "react";
import { SelectionContext } from "../inbox-bulk/selection-context";
import { SelectRow } from "../inbox-bulk/select-row";
import { useTranslation } from "react-i18next";
import { SpamDomainAction } from "./spam-domain-action";
import { ConversationRow } from "../../ui/inbox/conversation-row";
import {
  Button,
  ContextMenu,
  ContextMenuItem,
  ContextMenuContent,
  ContextMenuTrigger,
} from "../../ui/upstream";
import { channelBadgeLabel } from "./channel-options";
import {
  conversationHref,
  conversationLabel,
  peopleById,
  rowData,
  type Conversation,
  type ListContext,
  type Teammate,
} from "./conversation-list";

export interface ConversationRowsProps {
  onSnooze?: (item: Conversation) => void;
  workspaceId: string;
  /** The list that the rows belong to; each row link keeps it. */
  context: ListContext;
  items: readonly Conversation[];
  people: readonly Teammate[];
  /** The open conversation or the keyboard highlight. */
  activeId: string | null;
  onOpen: (id: string) => void;
  /** The next page of the list, when there is one. */
  more?: { loading: boolean; load: () => void };
}

/** The rows of a conversation list and the "Load more" button. */
export function ConversationRows(props: ConversationRowsProps) {
  const { t } = useTranslation("quills");
  const selection = useContext(SelectionContext);
  const people = peopleById(props.people);
  const labels = {
    unknown: t("team-conversations.unknown"),
    resolved: t("team-conversations.status.closed"),
    spam: t("team-conversations.filters.spam"),
  };
  return (
    <>
      <ul className="grid grid-cols-1 gap-0.5">
        {props.items.map((item) => {
          const row = (
            <li key={item.id}>
              <SelectRow
                id={item.id}
                name={conversationLabel(item, labels.unknown)}
              >
                <ConversationRow
                  href={conversationHref(
                    props.workspaceId,
                    item.id,
                    props.context,
                  )}
                  onOpen={() => props.onOpen(item.id)}
                  selected={item.id === props.activeId}
                  assistantLabel={
                    item.assistantStatus
                      ? t("team-conversations.agent.badge")
                      : undefined
                  }
                  isPrivate={item.visibility === "private"}
                  starred={item.isStarred}
                  snoozedUntil={
                    item.status === "snoozed" ? item.snoozedUntil : undefined
                  }
                  channelLabel={channelBadgeLabel(item.channel, item.source, t)}
                  {...rowData(item, people, labels)}
                />
              </SelectRow>
              {!props.context.savedView &&
                props.context.status === "spam" &&
                item.visitorEmail?.includes("@") && (
                  <SpamDomainAction domain={item.visitorEmail.split("@")[1]!} />
                )}
            </li>
          );
          const selected = selection?.selected.has(item.id);
          if (!selected && (!props.onSnooze || item.status === "closed"))
            return row;
          return (
            <ContextMenu key={item.id}>
              <ContextMenuTrigger asChild>{row}</ContextMenuTrigger>
              <ContextMenuContent>
                {selected ? (
                  <ContextMenuItem onClick={selection?.show}>
                    {t("team-conversations.bulk.actions")}
                  </ContextMenuItem>
                ) : (
                  <ContextMenuItem onClick={() => props.onSnooze?.(item)}>
                    {item.status === "open"
                      ? t("team-conversations.snooze")
                      : t("team-conversations.unsnooze")}
                  </ContextMenuItem>
                )}
              </ContextMenuContent>
            </ContextMenu>
          );
        })}
      </ul>
      {props.more ? (
        <Button
          variant="ghost"
          className="mt-1 w-full"
          loading={props.more.loading}
          onClick={props.more.load}
        >
          {t("team-conversations.loadMore")}
        </Button>
      ) : null}
    </>
  );
}
