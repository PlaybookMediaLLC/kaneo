import { z } from "zod";

export const MESSAGING_CHANNELS = [
  "whatsapp",
  "instagram",
  "facebook_messenger",
  "discord",
  "sms",
] as const;
export type MessagingChannel = (typeof MESSAGING_CHANNELS)[number];
export const messagingChannelSchema = z.enum(MESSAGING_CHANNELS);

export const VOICE_CHANNEL = "voice" as const;
export type VoiceChannel = typeof VOICE_CHANNEL;

export const ALL_SUPPORT_CHANNELS = [
  "messenger",
  "email",
  "github",
  "voice",
  "whatsapp",
  "instagram",
  "facebook_messenger",
  "discord",
  "sms",
] as const;
export type SupportChannel = (typeof ALL_SUPPORT_CHANNELS)[number];
export const supportChannelSchema = z.enum(ALL_SUPPORT_CHANNELS);

export type MetaProvider = "whatsapp" | "instagram" | "facebook_messenger";

export const normalizedChannelMessageSchema = z.object({
  provider: messagingChannelSchema,
  externalMessageId: z.string().min(1),
  externalThreadId: z.string().min(1),
  senderExternalId: z.string().min(1),
  senderName: z.string().nullable(),
  body: z.string(),
  timestampIso: z.string(),
  mediaUrls: z.array(z.string()),
});
export type NormalizedChannelMessage = z.infer<
  typeof normalizedChannelMessageSchema
>;

export const normalizedVoiceTurnSchema = z.object({
  callSid: z.string().min(1),
  from: z.string(),
  to: z.string(),
  callStatus: z.string(),
  speechResult: z.string().nullable(),
  confidence: z.number().min(0).max(1).nullable(),
  digits: z.string().nullable(),
  recordingUrl: z.string().nullable(),
  callDurationSecs: z.number().int().min(0).nullable(),
});
export type NormalizedVoiceTurn = z.infer<typeof normalizedVoiceTurnSchema>;

export type NormalizedDiscordInteraction =
  | { kind: "ping" }
  | {
      kind: "turn";
      externalMessageId: string;
      channelId: string;
      authorId: string;
      authorName: string | null;
      content: string;
      commandName?: string;
    }
  | { kind: "unsupported"; rawType: number | null };

export type BuildTwimlGatherXmlInput = {
  sayText?: string;
  actionUrl?: string;
  hangup?: boolean;
  handoffNumber?: string;
  language?: string;
  speechTimeout?: string;
};
