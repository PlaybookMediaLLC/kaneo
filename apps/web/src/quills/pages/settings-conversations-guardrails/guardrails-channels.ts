import type {
  AssistantChannel,
  AssistantChannelConfig,
  AssistantChannelMode,
} from "./guardrails.type";

export const ASSISTANT_CHANNELS: readonly AssistantChannel[] = [
  "messenger",
  "email",
  "widget",
  "voice",
  "whatsapp",
  "instagram",
  "facebook_messenger",
  "discord",
  "sms",
];

export const ASSISTANT_CHANNEL_MODES: readonly AssistantChannelMode[] = [
  "off",
  "draft",
  "auto",
];

export const CHANNEL_COPY_KEYS: Record<
  AssistantChannel,
  { title: string; description: string }
> = {
  messenger: {
    title: "ai-studio.guardrails.channels.messenger",
    description: "ai-studio.guardrails.channels.messengerDescription",
  },
  email: {
    title: "ai-studio.guardrails.channels.email",
    description: "ai-studio.guardrails.channels.emailDescription",
  },
  widget: {
    title: "ai-studio.guardrails.channels.widget",
    description: "ai-studio.guardrails.channels.widgetDescription",
  },
  voice: {
    title: "ai-studio.guardrails.channels.voice",
    description: "ai-studio.guardrails.channels.voiceDescription",
  },
  whatsapp: {
    title: "ai-studio.guardrails.channels.whatsapp",
    description: "ai-studio.guardrails.channels.whatsappDescription",
  },
  instagram: {
    title: "ai-studio.guardrails.channels.instagram",
    description: "ai-studio.guardrails.channels.instagramDescription",
  },
  facebook_messenger: {
    title: "ai-studio.guardrails.channels.facebook_messenger",
    description: "ai-studio.guardrails.channels.facebook_messengerDescription",
  },
  discord: {
    title: "ai-studio.guardrails.channels.discord",
    description: "ai-studio.guardrails.channels.discordDescription",
  },
  sms: {
    title: "ai-studio.guardrails.channels.sms",
    description: "ai-studio.guardrails.channels.smsDescription",
  },
};

export const CHANNEL_MODE_LABEL_KEYS: Record<AssistantChannelMode, string> = {
  off: "ai-studio.guardrails.channels.modes.off",
  draft: "ai-studio.guardrails.channels.modes.draft",
  auto: "ai-studio.guardrails.channels.modes.auto",
};

export function mergeAssistantChannels(
  saved: readonly AssistantChannelConfig[],
): AssistantChannelConfig[] {
  const byChannel = new Map(saved.map((item) => [item.channel, item]));
  return ASSISTANT_CHANNELS.map(
    (channel) =>
      byChannel.get(channel) ?? {
        channel,
        mode: "off",
        confidenceThreshold: 0.75,
      },
  );
}
