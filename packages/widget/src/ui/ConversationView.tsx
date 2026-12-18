import { conversationActivity } from "./conversation-activity.js";
import { HandoffButton } from "./HandoffButton.js";
import { Fragment, useEffect, useRef, type RefObject } from "react";
import { useConversationScroll } from "./useConversationScroll.js";
import { AttachmentGallery } from "./AttachmentGallery.js";
import { Composer } from "./Composer.js";
import { AnswerFeedback } from "./AnswerFeedback.js";
import { FeedbackCard } from "./FeedbackCard.js";
import { MessageFiles } from "./MessageFiles.js";
import { safeMediaUrl } from "./media.js";
import { messageTime } from "./message-time.js";
import type { Conversation, AnswerVote } from "./types.js";
import type { Draft } from "./useDrafts.js";
import { useLocale, useT } from "./i18n/useT.js";

import { formatCustomerStatus } from "./customer-status.js";

function safeCitationHref(url: string): string | undefined {
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  return safeMediaUrl(url);
}

function formatConversationStatusSubtitle(
  conversation: Conversation,
  locale: string,
): string | null {
  if (!conversation.customerStatus) return null;
  const label = formatCustomerStatus(conversation.customerStatus);
  if (!conversation.updatedAt) return label;
  const date = new Date(conversation.updatedAt);
  if (Number.isNaN(date.getTime())) return label;
  const formatted = date.toLocaleString(locale, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return `${label} · ${formatted}`;
}

export function ConversationView({
  conversation,
  attachmentsEnabled,
  attachmentReset,
  onFilesChange,
  draft,
  onChange,
  onReply,
  offline,
  onRead,
  reading,
  readError,
  scrollContainer,
  onOpenFile,
  onConfirmCard,
  onHandoff,
  onFeedback,
}: {
  conversation: Conversation;
  attachmentsEnabled?: boolean;
  attachmentReset?: number;
  onFilesChange?: (files: readonly File[]) => void;
  draft: Draft;
  onChange: (body: string) => void;
  onReply?: () => void;
  offline: boolean;
  onRead?: () => void;
  reading: boolean;
  readError: string;
  scrollContainer: RefObject<HTMLDivElement | null>;
  /** Resolves with a short-lived download URL of a file of this conversation. */
  onOpenFile?: (fileId: string) => Promise<string>;
  onConfirmCard?: (
    messageId: string,
    card: { title: string; body: string },
  ) => Promise<unknown>;
  onFeedback?: (messageId: string, vote: AnswerVote) => Promise<unknown>;
  onHandoff?: () => Promise<unknown>;
}) {
  const t = useT();
  const locale = useLocale();
  const scroll = useConversationScroll(conversation, scrollContainer);
  const { handedOff, lastReply, assistantTyping } =
    conversationActivity(conversation);
  const acknowledged = useRef(false);
  useEffect(() => {
    // Capture and position the opening unread boundary before a host can clear it.
    if (!acknowledged.current) {
      acknowledged.current = true;
      onRead?.();
    }
  }, [onRead]);
  const stamps = conversation.messages.map((message) =>
    messageTime(message.sentAt, locale),
  );
  return (
    <article className="qb-conversation-view">
      <div
        className="qb-thread"
        ref={scroll.thread}
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-label={conversation.title}
      >
        <h1>{conversation.title}</h1>
        {formatConversationStatusSubtitle(conversation, locale) ? (
          <p className="qb-section-description">
            {formatConversationStatusSubtitle(conversation, locale)}
          </p>
        ) : null}
        {(conversation.unreadCount ?? 0) > 0 && onRead && (
          <button
            type="button"
            className="qb-text-button"
            disabled={reading || offline}
            onClick={onRead}
          >
            {reading ? t("Marking as read…") : t("Mark as read")}
          </button>
        )}
        {readError && (
          <p className="qb-form-error" role="alert">
            {readError}
          </p>
        )}
        {conversation.messages.map((message, index) => {
          const stamp = stamps[index];
          const newDay = stamp?.day !== stamps[index - 1]?.day;
          const previous = conversation.messages[index - 1];
          const grouped =
            !newDay &&
            previous?.author === message.author &&
            !!previous?.fromAssistant === !!message.fromAssistant &&
            previous?.fromVisitor === message.fromVisitor;
          const citations = (message.citations ?? []).flatMap((item) => {
            const href = safeCitationHref(item.url);
            return href ? [{ ...item, href }] : [];
          });
          return (
            <Fragment key={message.id}>
              {message.id === scroll.firstUnread && (
                <div className="qb-unread-divider" ref={scroll.unread}>
                  {t("New messages")}
                </div>
              )}
              {newDay && stamp && <p className="qb-message-day">{stamp.day}</p>}
              <div
                className="qb-message"
                data-visitor={message.fromVisitor ?? false}
                data-grouped={grouped}
              >
                <strong>
                  {message.fromAssistant ? (
                    <span className="qb-agent-label">
                      <span aria-hidden="true" className="qb-avatar">
                        {(message.author || t("Assistant")).slice(0, 1)}
                      </span>
                      {message.author || t("Assistant")}{" "}
                      <span className="qb-ai">{t("AI")}</span>
                    </span>
                  ) : (
                    message.author
                  )}
                </strong>
                <p>{message.body}</p>
                {citations.length > 0 && (
                  <div className="qb-citations" aria-label={t("Sources")}>
                    <span className="qb-citations-label">{t("Sources")}:</span>
                    {citations.map((citation) => (
                      <a
                        key={`${citation.href}:${citation.title}`}
                        className="qb-citation-chip"
                        href={citation.href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {citation.title}
                      </a>
                    ))}
                  </div>
                )}
                {onFeedback &&
                  message.fromAssistant &&
                  !handedOff &&
                  index === lastReply && (
                    <AnswerFeedback
                      message={message}
                      offline={offline}
                      onFeedback={onFeedback}
                    />
                  )}
                {message.feedbackCard && (
                  <FeedbackCard
                    card={message.feedbackCard}
                    offline={offline}
                    onConfirm={
                      onConfirmCard &&
                      (() => onConfirmCard(message.id, message.feedbackCard!))
                    }
                  />
                )}
                <AttachmentGallery attachments={message.attachments} />
                <MessageFiles files={message.files} onOpen={onOpenFile} />
                {(stamp || message.fromVisitor) && (
                  <span className="qb-message-meta">
                    {stamp && <time dateTime={stamp.iso}>{stamp.time}</time>}
                    {message.fromVisitor && <span>{t("Sent")}</span>}
                  </span>
                )}
              </div>
            </Fragment>
          );
        })}
        {assistantTyping && !offline && (
          <div className="qb-assistant-typing">
            <span className="qb-sr-only">{t("AI is preparing a reply")}</span>
            <span className="qb-ai" aria-hidden="true">
              {t("AI")}
            </span>
            <span className="qb-typing-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </div>
        )}
      </div>
      {scroll.away && (
        <button
          type="button"
          className="qb-jump-latest"
          onClick={() => {
            scroll.jump();
            scrollContainer.current?.focus({ preventScroll: true });
          }}
        >
          {t("Jump to latest")}
        </button>
      )}
      {onHandoff && (
        <HandoffButton
          onHandoff={onHandoff}
          handedOff={handedOff}
          offline={offline}
        />
      )}
      <Composer
        kind="reply"
        attachmentsEnabled={attachmentsEnabled}
        attachmentReset={attachmentReset}
        onFilesChange={onFilesChange}
        draft={draft}
        onChange={onChange}
        onSubmit={onReply}
        offline={offline}
      />
    </article>
  );
}
