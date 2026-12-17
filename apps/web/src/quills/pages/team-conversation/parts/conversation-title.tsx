import { useTranslation } from "react-i18next";
import { SnoozeLabel } from "../../../ui/inbox/snooze-label";
import type { GetConversationResponse } from "../../../api/team/get-conversation";

export interface ConversationTitleProps {
  conversation?: GetConversationResponse;
  name: string;
}

export function ConversationTitle({
  conversation,
  name,
}: ConversationTitleProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="min-w-0">
      <h1 tabIndex={-1} className="truncate font-semibold outline-none">
        {conversation ? name : t("team-conversations.conversation")}
      </h1>
      {conversation?.status === "snoozed" && (
        <SnoozeLabel until={conversation.snoozedUntil} />
      )}
      {conversation?.tags.length ? (
        <p
          className="truncate text-xs text-muted-foreground"
          aria-label={t("team-conversations.properties.tags")}
        >
          {conversation.tags.map((tag) => tag.name).join(" · ")}
        </p>
      ) : null}
      {conversation?.subject ? (
        <p className="truncate text-xs text-muted-foreground">
          {conversation.subject}
        </p>
      ) : null}
    </div>
  );
}
