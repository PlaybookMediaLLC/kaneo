import { addDays, addHours, addMinutes, nextMonday, set } from "date-fns";

const weekdays = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

export function snoozeOptions(now: Date) {
  const morning = set(now, {
    hours: 9,
    minutes: 0,
    seconds: 0,
    milliseconds: 0,
  });
  return [
    ["team-conversations.wake.later", addHours(now, 3)],
    ["team-conversations.wake.tomorrow", addDays(morning, 1)],
    ["team-conversations.wake.monday", nextMonday(morning)],
    ["team-conversations.wake.week", addDays(now, 7)],
  ] as const;
}

export function wakeLabel(date: Date, locale: string) {
  return date.toLocaleString(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// Reject dates normalized by the browser, including non-existent local hours on DST changes.
function localTime(day: Date, hour: number, minute: number) {
  const time = set(day, {
    hours: hour,
    minutes: minute,
    seconds: 0,
    milliseconds: 0,
  });
  return time.getHours() === hour && time.getMinutes() === minute ? time : null;
}

export function parseWakeTime(value: string, now: Date) {
  const text = value.trim().toLowerCase();
  const relative = /^in (\d{1,3}) (minute|hour|day|week)s?$/.exec(text);
  if (relative) {
    const n = Number(relative[1]);
    if (!n) return null;
    if (relative[2] === "minute") return addMinutes(now, n);
    if (relative[2] === "hour") return addHours(now, n);
    return addDays(now, relative[2] === "week" ? 7 * n : n);
  }
  return parseWeekday(text, now) ?? parseLocalDate(text, now);
}

function parseWeekday(text: string, now: Date) {
  const weekday = /^([a-z]{3,9}) (\d{1,2})(?::([0-5]\d))?\s*(am|pm)?$/.exec(
    text,
  );
  if (!weekday) return null;
  const index = weekdays.findIndex(
    (day) => day === weekday[1] || day.slice(0, 3) === weekday[1],
  );
  const minute = Number(weekday[3] ?? 0);
  let hour = Number(weekday[2]);
  if (index < 0 || hour > 23 || (weekday[4] && (hour < 1 || hour > 12)))
    return null;
  if (weekday[4]) hour = (hour % 12) + (weekday[4] === "pm" ? 12 : 0);
  const day = addDays(now, (index + 7 - now.getDay()) % 7);
  const candidate = localTime(day, hour, minute);
  if (!candidate || candidate > now) return candidate;
  return localTime(addDays(day, 7), hour, minute);
}

function parseLocalDate(text: string, now: Date) {
  const iso = /^(\d{4})-(\d\d)-(\d\d)t(\d\d):(\d\d)$/.exec(text);
  if (!iso) return null;
  const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 12);
  if (
    date.getFullYear() !== Number(iso[1]) ||
    date.getMonth() + 1 !== Number(iso[2]) ||
    date.getDate() !== Number(iso[3])
  )
    return null;
  const result = localTime(date, Number(iso[4]), Number(iso[5]));
  return result && result > now ? result : null;
}
