import type { EvalChannel } from "./eval-run.type";

export const EVAL_CHANNELS: readonly EvalChannel[] = [
  "all",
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

export const EVAL_CHANNEL_KEY: Record<EvalChannel, string> = {
  all: "ai-studio.evals.channels.all",
  messenger: "ai-studio.evals.channels.messenger",
  email: "ai-studio.evals.channels.email",
  widget: "ai-studio.evals.channels.widget",
  voice: "ai-studio.evals.channels.voice",
  whatsapp: "ai-studio.evals.channels.whatsapp",
  instagram: "ai-studio.evals.channels.instagram",
  facebook_messenger: "ai-studio.evals.channels.facebook_messenger",
  discord: "ai-studio.evals.channels.discord",
  sms: "ai-studio.evals.channels.sms",
};

export function evalChannelLabelKey(channel: string): string | null {
  return EVAL_CHANNEL_KEY[channel as EvalChannel] ?? null;
}
