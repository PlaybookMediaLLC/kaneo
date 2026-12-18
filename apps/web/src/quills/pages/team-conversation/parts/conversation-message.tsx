import { Link } from "@tanstack/react-router";
import { ChevronRight, ShieldAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListConversationMessagesResponse } from "../../../api/team/list-conversation-messages";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { MessageBubble } from "../../../ui/inbox/message-bubble";
import { PageContext } from "../../../ui/page-context";
import {
  Button,
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "../../../ui/upstream";
import { AssistantSources } from "./assistant-sources";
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
function messageKind(message: ConversationMessageProps["message"]) {
  if (message.isInternal) return "note";
  return message.senderType === "agent" ? "self" : "other";
}

function messageAuthor(
  {
    message,
    customerName,
    customerAvatarUrl,
    authorAvatarUrl,
  }: ConversationMessageProps,
  teammate: string,
  agent: string,
) {
  if (message.senderType === "visitor")
    return { name: customerName, avatarUrl: customerAvatarUrl };
  return {
    name:
      message.systemKind === "assistant_handoff"
        ? agent
        : (message.authorName ?? teammate),
    avatarUrl: authorAvatarUrl,
  };
}

function MessagePlainBody({
  workspaceId,
  content,
  isSystem,
}: {
  workspaceId: string;
  content: string;
  isSystem: boolean;
}) {
  const { t } = useTranslation("quills");
  const prevMatch = isSystem
    ? /^Follow-up to closed conversation (conversation_[a-z0-9]+)\.?$/i.exec(
        content.trim(),
      )
    : null;
  if (prevMatch?.[1]) {
    return (
      <p className="whitespace-pre-wrap">
        {t("team-conversations.followUpFrom", {
          defaultValue: "Follow-up to closed conversation ",
        })}
        <Link
          to={teamHref(workspaceId, `/conversations/${prevMatch[1]}`)}
          className="underline underline-offset-4"
        >
          {prevMatch[1]}
        </Link>
      </p>
    );
  }
  return <p className="whitespace-pre-wrap">{content}</p>;
}

export function ConversationMessage(props: ConversationMessageProps) {
  const { message, onRedact } = props;
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  return (
    <MessageBubble
      kind={messageKind(message)}
      author={messageAuthor(
        props,
        t("team-conversations.teammate"),
        t("team-conversations.agent.fromAgent"),
      )}
      time={message.createdAt}
      footer={props.footer}
    >
      {message.fromAssistant && (
        <span className="inline-block rounded border px-1.5 text-xs font-medium">
          {t("team-conversations.agent.badge")}
        </span>
      )}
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
        <MessagePlainBody
          workspaceId={props.workspaceId}
          content={message.content}
          isSystem={message.senderType === "system"}
        />
      ) : null}
      {message.fromAssistant && message.citations?.length ? (
        <Collapsible className="mt-1 text-xs">
          <CollapsibleTrigger className="inline-flex items-center gap-1 data-panel-open:[&_svg]:rotate-90">
            <ChevronRight
              aria-hidden="true"
              className="size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none"
            />
            {t("team-conversations.agent.sources")}
          </CollapsibleTrigger>
          <CollapsiblePanel>
            <AssistantSources sources={message.citations} />
          </CollapsiblePanel>
        </Collapsible>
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
      ) : team.permissions.update && message.senderType !== "system" ? (
        <div className="mt-1 flex justify-end">
          <Button
            type="button"
            variant="link"
            size="xs"
            onClick={() => onRedact(message.id)}
            className="h-auto p-0 text-xs font-normal text-muted-foreground hover:text-foreground"
          >
            {t("team-conversations.redactAction")}
          </Button>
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
