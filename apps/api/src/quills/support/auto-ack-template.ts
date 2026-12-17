// Route-module helper: framework/boundaries.test.ts applies the same import restrictions as ../framework/define-route.
import { computeOfficeHoursStatus } from "./office-hours-calc";
import { HTTPException } from "hono/http-exception";

export const ackVariables = [
  "customer.name",
  "workspace.name",
  "conversation.subject",
  "conversation.reference",
  "officeHours.nextOpen",
  "helpCenter.url",
] as const;

const variablePattern = /\{\{\s*([\w.]+)\s*\}\}/g;

export function validateAckTemplate(text: string) {
  const rest = text.replace(variablePattern, (full, key: string) =>
    ackVariables.some((name) => name === key) ? "" : full,
  );
  if (rest.includes("{{") || rest.includes("}}"))
    throw new HTTPException(422, {
      message: "Unknown auto-acknowledgement variable",
    });
}

export function formatAckTemplate(
  text: string,
  values: Record<(typeof ackVariables)[number], string>,
  subject = false,
) {
  const rendered = text
    .replace(
      variablePattern,
      (_, key: keyof typeof values) => values[key] ?? "",
    )
    .replace(/[ \t]+/g, " ")
    .trim();
  return subject ? rendered.replace(/[\r\n]+/g, " ").slice(0, 200) : rendered;
}

export function ackNextOpening(hours: unknown, received: Date) {
  const office = computeOfficeHoursStatus(hours, received);
  return office.nextOpenAt && office.timezone
    ? new Intl.DateTimeFormat("en", {
        weekday: "long",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: office.timezone,
      }).format(new Date(office.nextOpenAt)) +
        " (" +
        office.timezone +
        ")"
    : "";
}
