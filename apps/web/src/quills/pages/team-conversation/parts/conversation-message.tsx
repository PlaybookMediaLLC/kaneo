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

type MessageRecord = ConversationMessageProps["message"];

function followUpConversationId(message: MessageRecord) {
  if (message.senderType !== "system" || !message.content) return null;
  return (
    /^Follow-up to closed conversation (conversation_[a-z0-9]+)\.?$/i.exec(
      message.content.trim(),
    )?.[1] ?? null
  );
}

function hasAssistantCitations(message: MessageRecord) {
  return Boolean(message.fromAssistant && message.citations?.length);
}

function canRedactMessage(message: MessageRecord, canUpdate: boolean) {
  return canUpdate && message.senderType !== "system";
}

function redactorName(message: MessageRecord, fallback: string) {
  return message.redactedByName ?? fallback;
}

function attachmentKey(
  messageId: string,
  fileId: string | null | undefined,
  index: number,
) {
  return fileId ?? `${messageId}:${index}`;
}

export function ConversationMessage(props: ConversationMessageProps) {
  const { message, onRedact } = props;
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const followUpId = followUpConversationId(message);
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
      ) : followUpId ? (
        <p className="whitespace-pre-wrap">
          {t("team-conversations.followUpFrom")}
          <Link
            to={teamHref(props.workspaceId, `/conversations/${followUpId}`)}
            className="underline underline-offset-4"
          >
            {followUpId}
          </Link>
        </p>
      ) : message.content ? (
        <p className="whitespace-pre-wrap">{message.content}</p>
      ) : null}
      {hasAssistantCitations(message) ? (
        <Collapsible className="mt-1 text-xs">
          <CollapsibleTrigger className="inline-flex items-center gap-1 data-panel-open:[&_svg]:rotate-90">
            <ChevronRight
              aria-hidden="true"
              className="size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none"
            />
            {t("team-conversations.agent.sources")}
          </CollapsibleTrigger>
          <CollapsiblePanel>
            <AssistantSources sources={message.citations ?? []} />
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
          key={attachmentKey(message.id, file.fileId, index)}
          workspaceId={props.workspaceId}
          fileId={file.fileId}
          name={file.name}
        />
      ))}
      {message.redactedAt ? (
        <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
          <ShieldAlert className="size-3.5" aria-hidden="true" />
          {t("team-conversations.redactedBadge", {
            name: redactorName(message, t("team-conversations.teammate")),
            date: new Date(message.redactedAt).toLocaleDateString(),
          })}
        </p>
      ) : canRedactMessage(message, team.permissions.update) ? (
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
