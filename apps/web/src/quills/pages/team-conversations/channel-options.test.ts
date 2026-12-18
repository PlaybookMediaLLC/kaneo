import { describe, expect, it } from "vite-plus/test";
import {
  channelBadgeLabel,
  channelFilters,
  isChannelFilter,
} from "./channel-options";

const labels: Record<string, string> = {
  "team-conversations.channels.badge.widget": "Widget",
  "team-conversations.channels.badge.slack": "Slack",
  "team-conversations.channels.badge.messenger": "Messenger",
  "team-conversations.channels.badge.voice": "Voice",
  "team-conversations.channels.badge.whatsapp": "WhatsApp",
  "team-conversations.channels.badge.email": "Email",
  "team-conversations.channels.badge.sms": "SMS",
  "team-conversations.channels.badge.discord": "Discord",
  "team-conversations.channels.badge.instagram": "Instagram",
  "team-conversations.channels.badge.facebook_messenger": "Messenger",
  "team-conversations.channels.badge.github": "GitHub",
};

const t = (key: string) => labels[key] ?? key;

describe("channel-options", () => {
  it("validates supported channel filters", () => {
    for (const channel of channelFilters) {
      expect(isChannelFilter(channel)).toBe(true);
    }
    expect(isChannelFilter("unknown")).toBe(false);
    expect(isChannelFilter(undefined)).toBe(false);
  });

  it("maps channel and source to concise row badge labels", () => {
    expect(channelBadgeLabel("messenger", "widget", t)).toBe("Widget");
    expect(channelBadgeLabel("messenger", "slack", t)).toBe("Slack");
    expect(channelBadgeLabel("messenger", "portal", t)).toBe("Messenger");
    expect(channelBadgeLabel("voice", "voice", t)).toBe("Voice");
    expect(channelBadgeLabel("whatsapp", "whatsapp", t)).toBe("WhatsApp");
    expect(
      channelBadgeLabel("facebook_messenger", "facebook_messenger", t),
    ).toBe("Messenger");
    expect(channelBadgeLabel("sms", "sms", t)).toBe("SMS");
    expect(channelBadgeLabel("custom", "custom", t)).toBe("custom");
  });
});
