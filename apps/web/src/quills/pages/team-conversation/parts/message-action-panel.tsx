import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button, Textarea } from "../../../ui/upstream";
import {
  reactionChoices,
  type MessageActions,
  type ThreadMessage,
} from "../use-message-actions";

export interface MessageActionPanelProps {
  mode: "edit" | "delete" | "react";
  message: ThreadMessage;
  actions: MessageActions;
  onClose: () => void;
}
export function MessageActionPanel({
  mode,
  message,
  actions,
  onClose,
}: MessageActionPanelProps) {
  const { t } = useTranslation("quills");
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      panel.current
        ?.querySelector<HTMLElement>(
          mode === "delete" ? "button:last-child" : "textarea,button",
        )
        ?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, [mode]);
  const [draft, setDraft] = useState(message.content);
  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-md border bg-background p-2 text-sm"
      role="group"
      ref={panel}
      onKeyDown={(event) => {
        if (
          event.key === "Escape" &&
          !event.nativeEvent.isComposing &&
          !actions.pending
        ) {
          event.stopPropagation();
          actions.clear();
          onClose();
        }
      }}
      aria-label={t("team-conversations.threadActions.more")}
    >
      {mode === "edit" && (
        <>
          <Textarea
            aria-label={t("team-conversations.threadActions.noteText")}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            disabled={actions.pending}
            maxLength={10000}
          />
          <Button
            type="button"
            size="sm"
            disabled={
              actions.pending ||
              !draft.trim() ||
              draft.trim() === message.content
            }
            onClick={() => actions.update(message.id, draft.trim(), onClose)}
          >
            {t("team-conversations.threadActions.apply")}
          </Button>
        </>
      )}
      {mode === "delete" && (
        <>
          <p>
            {message.isInternal
              ? t("team-conversations.threadActions.confirmNote")
              : t("team-conversations.threadActions.confirm")}
          </p>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={actions.pending}
            onClick={() => actions.remove(message.id, onClose)}
          >
            {t("team-conversations.threadActions.delete")}
          </Button>
        </>
      )}
      {mode === "react" &&
        reactionChoices.map((emoji) => {
          const reaction = message.reactions.find((r) => r.emoji === emoji);
          return (
            <Button
              type="button"
              size="sm"
              key={emoji}
              aria-pressed={Boolean(reaction?.reacted)}
              variant={reaction?.reacted ? "secondary" : "ghost"}
              disabled={actions.pending}
              onClick={() => actions.react(message, emoji)}
            >
              {emoji} {reaction?.count}
            </Button>
          );
        })}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={actions.pending}
        onClick={() => {
          actions.clear();
          onClose();
        }}
      >
        {mode === "react"
          ? t("team-conversations.threadActions.done")
          : t("team-conversations.threadActions.cancel")}
      </Button>
    </div>
  );
}
