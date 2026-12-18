import type { StatusTone } from "../../ui/upstream";
import type { QaReviewStatus } from "./qa-types";

export const QA_CHANNELS = [
  "messenger",
  "email",
  "widget",
  "voice",
  "whatsapp",
  "instagram",
  "facebook_messenger",
  "discord",
  "sms",
  "github",
] as const;

export type QaChannel = (typeof QA_CHANNELS)[number];

export const QA_CHANNEL_KEY: Record<QaChannel, string> = {
  messenger: "qa-releases.channels.messenger",
  email: "qa-releases.channels.email",
  widget: "qa-releases.channels.widget",
  voice: "qa-releases.channels.voice",
  whatsapp: "qa-releases.channels.whatsapp",
  instagram: "qa-releases.channels.instagram",
  facebook_messenger: "qa-releases.channels.facebook_messenger",
  discord: "qa-releases.channels.discord",
  sms: "qa-releases.channels.sms",
  github: "ai-studio.qa.channels.github",
};

export const QA_REVIEW_STATUS_FILTERS = [
  "all",
  "open",
  "reviewed",
  "added_to_eval",
  "dismissed",
] as const;

export type QaReviewStatusFilter = (typeof QA_REVIEW_STATUS_FILTERS)[number];

export const QA_REVIEW_STATUS_KEY: Record<QaReviewStatusFilter, string> = {
  all: "qa-releases.qa.filters.statuses.all",
  open: "qa-releases.qa.filters.statuses.open",
  reviewed: "qa-releases.qa.filters.statuses.reviewed",
  added_to_eval: "qa-releases.qa.filters.statuses.added_to_eval",
  dismissed: "qa-releases.qa.filters.statuses.dismissed",
};

export const REVIEW_STATUS_TONE: Record<QaReviewStatus, StatusTone> = {
  open: "warning",
  reviewed: "success",
  added_to_eval: "success",
  dismissed: "neutral",
};

export function qaChannelLabelKey(channel: string): string | null {
  return QA_CHANNEL_KEY[channel as QaChannel] ?? null;
}

export function formatQaTimestamp(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

export function slugifyCriterionId(name: string, index: number): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return slug || `criterion_${index + 1}`;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}
