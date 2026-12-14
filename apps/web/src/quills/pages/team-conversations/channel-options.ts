export const channelFilters = [
  "messenger",
  "email",
  "voice",
  "whatsapp",
  "instagram",
  "facebook_messenger",
  "discord",
  "sms",
  "github",
] as const;

export type ChannelFilter = (typeof channelFilters)[number];

export const CHANNEL_FILTER_KEYS: Record<ChannelFilter, string> = {
  messenger: "team-conversations.channels.messenger",
  email: "team-conversations.channels.email",
  voice: "team-conversations.channels.voice",
  whatsapp: "team-conversations.channels.whatsapp",
  instagram: "team-conversations.channels.instagram",
  facebook_messenger: "team-conversations.channels.facebook_messenger",
  discord: "team-conversations.channels.discord",
  sms: "team-conversations.channels.sms",
  github: "team-conversations.channels.github",
};

const CHANNEL_BADGE_KEYS: Record<string, string> = {
  widget: "team-conversations.channels.badge.widget",
  slack: "team-conversations.channels.badge.slack",
  messenger: "team-conversations.channels.badge.messenger",
  email: "team-conversations.channels.badge.email",
  voice: "team-conversations.channels.badge.voice",
  whatsapp: "team-conversations.channels.badge.whatsapp",
  instagram: "team-conversations.channels.badge.instagram",
  facebook_messenger: "team-conversations.channels.badge.facebook_messenger",
  discord: "team-conversations.channels.badge.discord",
  sms: "team-conversations.channels.badge.sms",
  github: "team-conversations.channels.badge.github",
};

export function isChannelFilter(value: unknown): value is ChannelFilter {
  return (
    typeof value === "string" &&
    (channelFilters as readonly string[]).includes(value)
  );
}

/** Concise channel badge label for a conversation row, distinguishing Widget and Slack under messenger. */
export function channelBadgeLabel(
  channel: string,
  source: string | null | undefined,
  t: (key: string) => string,
): string {
  if (channel === "messenger" && (source === "widget" || source === "slack")) {
    return t(CHANNEL_BADGE_KEYS[source]!);
  }
  const key = CHANNEL_BADGE_KEYS[channel];
  return key ? t(key) : channel;
}
