import type { GetNotificationPreferencesResponse } from "../api/team/get-notification-preferences";

/** The notification types that Quills sends (apps/api/src/quills/jobs/preferences.ts). */
export type NotificationType =
  | "post_status_changed"
  | "comment_created"
  | "conversation_assigned"
  | "note_mention"
  | "customer_reply_assigned"
  | "ticket_assigned"
  | "ticket_watch"
  | "promised_reply_breach"
  | "mailbox_alert"
  | "ai_budget_alert";
export type Channel = "inApp" | "email" | "push" | "slackDm";

/** The stored preferences, or the stored preferences with a change that is being saved. */
export interface ShownPreferences {
  emailStatusChange: boolean;
  emailNewComment: boolean;
  digestFrequency?: "off" | "hourly" | "daily";
  matrix: {
    type: string;
    inApp?: boolean | null;
    email?: boolean | null;
    push?: boolean | null;
    slackDm?: boolean | null;
  }[];
}

const legacy: Partial<
  Record<NotificationType, "emailStatusChange" | "emailNewComment">
> = {
  post_status_changed: "emailStatusChange",
  comment_created: "emailNewComment",
};

const QUIET_DEFAULTS: Partial<
  Record<NotificationType, Record<Channel, boolean>>
> = {
  note_mention: { inApp: true, email: true, push: true, slackDm: true },
  conversation_assigned: {
    inApp: true,
    email: true,
    push: true,
    slackDm: true,
  },
  customer_reply_assigned: {
    inApp: true,
    email: true,
    push: true,
    slackDm: true,
  },
  ticket_assigned: { inApp: true, email: true, push: true, slackDm: true },
  ticket_watch: { inApp: true, email: false, push: false, slackDm: false },
  promised_reply_breach: {
    inApp: true,
    email: true,
    push: false,
    slackDm: false,
  },
  mailbox_alert: { inApp: true, email: true, push: false, slackDm: false },
  ai_budget_alert: { inApp: true, email: true, push: false, slackDm: false },
};

/**
 * The value that the API applies (`wants` in apps/api/src/quills/jobs/preferences.ts): the matrix
 * cell, else the legacy mail flag for email, else quiet defaults (push/slackDm off, inApp on).
 */
export function effective(
  prefs: ShownPreferences,
  type: NotificationType,
  channel: Channel,
): boolean {
  const cell = prefs.matrix.find((entry) => entry.type === type)?.[channel];
  if (cell !== undefined && cell !== null) return cell;
  const legacyKey = legacy[type];
  if (channel === "email" && legacyKey) return prefs[legacyKey];
  const quiet = QUIET_DEFAULTS[type];
  if (quiet) return quiet[channel];
  return channel === "inApp";
}

/** The full matrix with one cell changed. The API replaces the stored matrix, so keep every other cell. */
export function withCell(
  matrix: GetNotificationPreferencesResponse["matrix"],
  type: NotificationType,
  channel: Channel,
  value: boolean,
) {
  const cells = matrix.some((cell) => cell.type === type)
    ? matrix
    : [
        ...matrix,
        { type, inApp: null, email: null, push: null, slackDm: null },
      ];
  return cells.map((cell) => {
    const next = cell.type === type ? { ...cell, [channel]: value } : cell;
    // The API takes a boolean or no value, not null.
    return {
      type: next.type,
      inApp: next.inApp ?? undefined,
      email: next.email ?? undefined,
      push: next.push ?? undefined,
      slackDm: next.slackDm ?? undefined,
    };
  });
}
