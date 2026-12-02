import { Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListConversationMessagesResponse } from "../../../api/team/list-conversation-messages";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { MessageBubble } from "../../../ui/inbox/message-bubble";
import { PageContext } from "../../../ui/page-context";
import { AttachmentLink } from "./attachment-link";
import { EmailHtmlBody } from "./email-html-body";
import { MessageEmailBar } from "./message-email-bar";
import type { ReactNode } from "react";
export interface ConversationMessageProps {
  message: ListConversationMessagesResponse["items"][number];
  workspaceId: string;
  conversationId?: string;
  customerName: string;
  customerAvatarUrl?: string | null;
  authorAvatarUrl?: string | null;
  footer?: ReactNode;
  onRedact: (id: string) => void;
}
export function ConversationMessage(props: ConversationMessageProps) {
  const { message, authorAvatarUrl, onRedact } = props;
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  return (
    <MessageBubble
      kind={
        message.isInternal
          ? "note"
          : message.senderType === "agent"
            ? "self"
            : "other"
      }
      author={
        message.senderType === "visitor"
          ? {
              name: props.customerName,
              avatarUrl: props.customerAvatarUrl,
            }
          : {
              name: message.authorName ?? t("team-conversations.teammate"),
              avatarUrl: authorAvatarUrl,
            }
      }
      time={message.createdAt}
      footer={props.footer}
    >
      {props.conversationId ? (
        <MessageEmailBar
          workspaceId={props.workspaceId}
          conversationId={props.conversationId}
          message={message}
        />
      ) : null}
      {message.htmlBody ? (
        <EmailHtmlBody
          html={message.htmlBody}
          quotedText={message.quotedText}
          quotedHtml={message.quotedHtml}
        />
      ) : message.content ? (
        <p className="whitespace-pre-wrap">{message.content}</p>
      ) : null}
      {/* A request shared from the right panel is an embed with no text. */}
      {message.embeds
        .filter((embed) => embed.kind === "post")
        .map((embed) => (
          <Link
            key={`${message.id}:${embed.id}`}
            to={teamHref(props.workspaceId, `/posts/${embed.id}`)}
            className="block underline underline-offset-4"
          >
            {t("team-conversations.sharedRequest")}
          </Link>
        ))}
      {message.attachments.map((file, index) => (
        <AttachmentLink
          key={file.fileId ?? `${message.id}:${index}`}
          workspaceId={props.workspaceId}
          fileId={file.fileId}
          name={file.name}
        />
      ))}
      {message.redactedAt ? (
        <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
          <ShieldAlert className="size-3.5" aria-hidden="true" />
          {t("team-conversations.redactedBadge", {
            name: message.redactedByName ?? t("team-conversations.teammate"),
            date: new Date(message.redactedAt).toLocaleDateString(),
          })}
        </p>
      ) : team.permissions.update ? (
        <div className="mt-1 flex justify-end">
          <button
            type="button"
            onClick={() => onRedact(message.id)}
            className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            {t("team-conversations.redactAction")}
          </button>
        </div>
      ) : null}
      {message.senderType === "visitor" ? (
        <PageContext
          context={message.widgetMetadata}
          className="mt-1 opacity-80"
        />
      ) : null}
    </MessageBubble>
  );
}
