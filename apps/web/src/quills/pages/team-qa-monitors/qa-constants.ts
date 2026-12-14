import type { QaReviewStatus } from "../../api/team/qa-monitors";
import type { StatusTone } from "../../ui/upstream";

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
] as const;

export const QA_REVIEW_STATUS_FILTERS = [
  "all",
  "open",
  "reviewed",
  "added_to_eval",
  "dismissed",
] as const;

export type QaReviewStatusFilter = (typeof QA_REVIEW_STATUS_FILTERS)[number];

export const REVIEW_STATUS_TONE: Record<QaReviewStatus, StatusTone> = {
  open: "warning",
  reviewed: "success",
  added_to_eval: "success",
  dismissed: "neutral",
};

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
