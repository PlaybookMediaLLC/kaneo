import { HTTPException } from "hono/http-exception";

const STRICT_ISO_DATE_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-](\d{2}):(\d{2}))?)?$/;

/**
 * Returns true when `dateStr` is a valid ISO 8601 date (`YYYY-MM-DD`) or
 * date-time whose calendar date and clock components do not roll over
 * (e.g. rejects `2025-02-31` and `2025-01-15T24:00:00Z`).
 */
export function isStrictIsoDateString(dateStr: string): boolean {
  const match = STRICT_ISO_DATE_RE.exec(dateStr);
  if (!match) return false;
  if (match[4] !== undefined) {
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);
    if (hour > 23 || minute > 59 || second > 59) return false;
  }
  if (match[9] !== undefined) {
    const tzHour = Number(match[9]);
    const tzMinute = Number(match[10]);
    if (tzHour > 23 || tzMinute > 59) return false;
  }
  if (Number.isNaN(Date.parse(dateStr))) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const calendarDate = new Date(0);
  calendarDate.setUTCFullYear(year, month - 1, day);
  calendarDate.setUTCHours(0, 0, 0, 0);
  return (
    calendarDate.getUTCFullYear() === year &&
    calendarDate.getUTCMonth() === month - 1 &&
    calendarDate.getUTCDate() === day
  );
}

/**
 * Validates and parses a date string. Throws an HTTPException if the string
 * is empty, cannot be parsed into a valid Date, or contains an ISO calendar
 * rollover (such as `2025-02-31`).
 */
export function validateAndParseDate(dateStr: string, fieldName: string): Date {
  const trimmed = dateStr.trim();
  if (trimmed === "") {
    throw new HTTPException(400, {
      message: `${fieldName} cannot be an empty string. Please provide a valid date or omit the field.`,
    });
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed) && !isStrictIsoDateString(trimmed)) {
    throw new HTTPException(400, {
      message: `Invalid ${fieldName} "${dateStr}". Please provide a valid date string (e.g. "2025-01-15" or "2025-01-15T10:30:00Z").`,
    });
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new HTTPException(400, {
      message: `Invalid ${fieldName} "${dateStr}". Please provide a valid date string (e.g. "2025-01-15" or "2025-01-15T10:30:00Z").`,
    });
  }
  return parsed;
}

/**
 * Validates that startDate is not after dueDate when both are provided.
 * Throws an HTTPException if the date range is logically invalid.
 */
export function validateDateRange(
  startDate: Date | undefined | null,
  dueDate: Date | undefined | null,
): void {
  if (startDate && dueDate && startDate.getTime() > dueDate.getTime()) {
    throw new HTTPException(400, {
      message:
        "Start date cannot be after due date. Please adjust the date range.",
    });
  }
}
