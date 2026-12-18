import {
  Bookmark,
  BookmarkMinus,
  Pencil,
  SmilePlus,
  Trash2,
} from "lucide-react";
import { type ReactNode, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { IconButton } from "../../../ui/inbox/icon-button";
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  RowActionsMenu,
  cn,
} from "../../../ui/upstream";
import {
  type MessageActions,
  type ThreadMessage,
} from "../use-message-actions";
import { MessageActionPanel } from "./message-action-panel";

export interface ThreadActionsProps {
  message: ThreadMessage;
  mine: boolean;
  actions: MessageActions;
  children: ReactNode;
}
export function ThreadActions({
  message,
  mine,
  actions,
  children,
}: ThreadActionsProps) {
  const { permissions } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const toolbar = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<"edit" | "delete" | "react" | null>(null);
  if (
    message.senderType === "system" ||
    message.redactedAt ||
    message.sendStatus !== "sent"
  )
    return children;
  const { quick, options } = messageOptions(
    { message, mine, actions },
    permissions,
    setPanel,
    t,
  );
  const body = (
    <div className="group/thread grid min-w-0 gap-1">
      {children}
      <div
        className={cn(
          "flex flex-wrap items-center gap-1 text-xs text-muted-foreground",
          message.senderType === "agent" && "justify-end",
        )}
      >
        {message.editedAt && (
          <span>{t("team-conversations.threadActions.edited")}</span>
        )}
        {message.flaggedAt && (
          <Bookmark
            className="size-3 fill-current"
            aria-label={t("team-conversations.threadActions.saved")}
          />
        )}
        {message.reactions.map((r) => (
          <span key={r.emoji}>
            {r.emoji} {r.count}
          </span>
        ))}
        {options.length > 0 && (
          <div
            ref={toolbar}
            className="flex items-center rounded-md bg-background text-foreground [@media(hover:hover)]:opacity-0 group-hover/thread:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100"
          >
            {quick.map(({ id, label, icon: Icon, onSelect }) => (
              <IconButton
                key={id}
                data-action={id}
                label={label}
                disabled={actions.pending}
                onClick={onSelect}
              >
                <Icon aria-hidden="true" />
              </IconButton>
            ))}
            <RowActionsMenu
              label={t("team-conversations.threadActions.more")}
              actions={options}
            />
          </div>
        )}
      </div>
    </div>
  );
  return (
    <>
      {options.length ? (
        <ContextMenu>
          <ContextMenuTrigger asChild>{body}</ContextMenuTrigger>
          <ContextMenuContent>
            {options.map((option) => (
              <ContextMenuItem
                key={option.id}
                disabled={option.disabled}
                onClick={option.onSelect}
              >
                {option.label}
              </ContextMenuItem>
            ))}
          </ContextMenuContent>
        </ContextMenu>
      ) : (
        body
      )}
      {panel && (
        <MessageActionPanel
          key={panel}
          mode={panel}
          actions={actions}
          message={message}
          onClose={() => {
            setPanel(null);
            toolbar.current
              ?.querySelector<HTMLButtonElement>(
                `button[data-action="${panel}"],button:last-child`,
              )
              ?.focus();
          }}
        />
      )}
    </>
  );
}

function messageOptions(
  { message, mine, actions }: Omit<ThreadActionsProps, "children">,
  permissions: ReturnType<typeof useTeamRuntime>["permissions"],
  setPanel: (mode: "edit" | "delete" | "react") => void,
  t: (key: string) => string,
) {
  const canEdit = mine && message.isInternal && message.senderType === "agent";
  const save = {
    id: "save",
    label: message.flaggedAt
      ? t("team-conversations.threadActions.unsave")
      : t("team-conversations.threadActions.save"),
    icon: message.flaggedAt ? BookmarkMinus : Bookmark,
    onSelect: () => actions.save(message),
  };
  const react = {
    id: "react",
    label: t("team-conversations.threadActions.react"),
    icon: SmilePlus,
    onSelect: () => setPanel("react"),
  };
  const edit = {
    id: "edit",
    label: t("team-conversations.threadActions.edit"),
    icon: Pencil,
    onSelect: () => setPanel("edit"),
  };
  const remove = {
    id: "delete",
    label: t("team-conversations.threadActions.delete"),
    icon: Trash2,
    destructive: true,
    onSelect: () => setPanel("delete"),
  };
  const quick = permissions.update
    ? [react, save, ...(canEdit ? [edit] : [])]
    : [];
  const options = [...quick, ...(permissions.delete ? [remove] : [])].map(
    (action) => ({ ...action, disabled: actions.pending }),
  );
  return { quick, options };
}
