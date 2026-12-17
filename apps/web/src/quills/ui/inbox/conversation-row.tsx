import { Lock, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { compactTime, shortDate } from "../../core/short-date";
import { PersonAvatar } from "../person-avatar";
import { cn } from "../upstream";
import type { InboxBadge, InboxPerson } from "./inbox-types";
import { SnoozeLabel } from "./snooze-label";
import { RowBadge } from "./row-badge";
import { useRowLink } from "./use-row-link";

export interface ConversationRowProps {
  /** The item address: a modified click or a middle click opens it in a new tab. */
  href: string;
  /** Opens the item in the app. */
  onOpen: () => void;
  /** The open item or the keyboard highlight. */
  selected?: boolean;
  /** The customer, or the requester of a ticket. */
  person: InboxPerson;
  /** A subject or a ticket title, before the preview. */
  title?: string | null;
  /** The plain-text preview line. Pass Markdown through `plainText` first. */
  preview?: string | null;
  /** An ISO time, such as the last message. */
  time: string;
  /** The teammate in charge, as a mini avatar. */
  assignee?: InboxPerson | null;
  /** A status badge at the end of the preview line, such as "Resolved". */
  badge?: InboxBadge | null;
  /** Concise omni-channel source/channel pill label, such as "Voice" or "WhatsApp". */
  channelLabel?: string | null;
  assistantLabel?: string;
  unread?: boolean;
  isPrivate?: boolean;
  starred?: boolean;
  snoozedUntil?: string | null;
}

/** A conversation or ticket row: avatar, name, date, preview, assignee and status badge. */
export function ConversationRow(props: ConversationRowProps) {
  const { t, i18n } = useTranslation("quills");
  const link = useRowLink(props.onOpen, props.selected);
  return (
    <a
      href={props.href}
      {...link}
      data-snoozed={props.snoozedUntil !== undefined}
      className="data-[snoozed=true]:text-muted-foreground relative flex min-w-0 gap-3 rounded-lg px-3 py-2.5 text-sm outline-none transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-[current]:bg-foreground/6"
    >
      <PersonAvatar
        colored
        name={props.person.name}
        avatarUrl={props.person.avatarUrl}
        className="size-9 text-xs"
      />
      <span className="min-w-0 flex-1">
        {props.snoozedUntil !== undefined && (
          <SnoozeLabel until={props.snoozedUntil} />
        )}
        <span className="flex items-baseline gap-2">
          <span
            className={cn("min-w-0 flex-1 truncate font-medium", {
              "font-semibold": props.unread,
            })}
          >
            {props.person.name}
          </span>
          {props.channelLabel ? (
            <span className="inline-flex shrink-0 items-center rounded border border-border bg-muted/70 px-1.5 py-0.5 text-xs font-medium leading-none text-muted-foreground">
              {props.channelLabel}
            </span>
          ) : null}
          {props.isPrivate ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-border bg-muted px-1 py-0.5 text-xs font-medium text-muted-foreground">
              <Lock className="size-2.5" aria-hidden="true" />
              {t("team-conversations.mailbox.privateBadge")}
            </span>
          ) : null}
          {props.starred ? (
            <span className="inline-flex shrink-0 items-center text-foreground">
              <Star className="size-3 fill-current" aria-hidden="true" />
              <span className="sr-only">
                {t("team-conversations.mailbox.starred")}
              </span>
            </span>
          ) : null}
          {props.unread ? (
            <span className="sr-only">{t("inbox.unread")}</span>
          ) : null}
          <time
            dateTime={props.time}
            title={shortDate(props.time, i18n.language)}
            className="shrink-0 text-xs text-faint-foreground"
          >
            {compactTime(props.time, i18n.language)}
          </time>
        </span>
        <span className="mt-0.5 flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-muted-foreground">
            {props.title ? (
              <>
                <span className="text-foreground">{props.title}</span>{" "}
                <span
                  aria-hidden="true"
                  className="me-1 before:content-['·']"
                />
              </>
            ) : null}
            {props.preview}
          </span>
          {props.assistantLabel ? (
            <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
              {props.assistantLabel}
            </span>
          ) : null}
          {props.assignee ? (
            <span className="flex shrink-0" title={props.assignee.name ?? ""}>
              <PersonAvatar
                colored
                name={props.assignee.name}
                avatarUrl={props.assignee.avatarUrl}
                className="size-5"
              />
              <span className="sr-only">
                {t("inbox.assignedTo", { name: props.assignee.name ?? "" })}
              </span>
            </span>
          ) : null}
          {props.badge ? <RowBadge badge={props.badge} /> : null}
        </span>
      </span>
    </a>
  );
}
