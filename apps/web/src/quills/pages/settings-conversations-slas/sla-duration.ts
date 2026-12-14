export const DURATION_UNITS = ["minutes", "hours", "days"] as const;
export type DurationUnit = (typeof DURATION_UNITS)[number];

export const DURATION_UNIT_KEYS: Record<DurationUnit, string> = {
  minutes: "support-ops.slas.units.minutes",
  hours: "support-ops.slas.units.hours",
  days: "support-ops.slas.units.days",
};

export const MAX_TARGET_SECS = 365 * 86400;

const UNIT_SECONDS: Record<DurationUnit, number> = {
  minutes: 60,
  hours: 3600,
  days: 86400,
};

export interface DurationInputState {
  amount: string;
  unit: DurationUnit;
}

export function formatDurationSecs(secs: number): string {
  if (secs % 86400 === 0) return `${secs / 86400}d`;
  if (secs % 3600 === 0) return `${secs / 3600}h`;
  if (secs % 60 === 0) return `${secs / 60}m`;
  return `${secs}s`;
}

export function splitDuration(secs: number | null): DurationInputState {
  if (secs == null) return { amount: "", unit: "minutes" };
  if (secs % 86400 === 0) return { amount: String(secs / 86400), unit: "days" };
  if (secs % 3600 === 0) return { amount: String(secs / 3600), unit: "hours" };
  return {
    amount: String(Math.max(1, Math.round(secs / 60))),
    unit: "minutes",
  };
}

export function parseDurationToSeconds(
  state: DurationInputState,
): number | null | "invalid" {
  const trimmed = state.amount.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num <= 0) return "invalid";
  const secs = num * UNIT_SECONDS[state.unit];
  if (secs < 1 || secs > MAX_TARGET_SECS) return "invalid";
  return secs;
}
