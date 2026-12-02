import { z } from "../openapi";

const isoTimestamp = z.string().openapi({ format: "date-time" });

export const activeSessionSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the session. Session tokens are never returned.",
      example: "soermrtacx0z70uq94qjhn8o",
    }),
    browser: z.string().nullable().openapi({
      description:
        "Browser read from the session's user agent: Edge, Opera, Samsung Internet, Firefox, Chrome or Safari. Null when the user agent is missing or not recognized.",
      example: "Firefox",
    }),
    os: z.string().nullable().openapi({
      description:
        "Operating system or device read from the session's user agent: iPhone, iPad, Android, ChromeOS, macOS, Windows or Linux. Null when the user agent is missing or not recognized.",
      example: "macOS",
    }),
    ipAddress: z.string().nullable().openapi({
      description:
        "IP address the session was created from, as recorded at sign-in. Null when it was not recorded.",
      example: "203.0.113.24",
    }),
    createdAt: isoTimestamp.openapi({
      description: "Time the session was created (the sign-in), in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    lastActiveAt: isoTimestamp.openapi({
      description:
        "When the session was last refreshed, in UTC. Sessions refresh about once a day while in use.",
      example: "2026-11-30T08:15:00.000Z",
    }),
    expiresAt: isoTimestamp.openapi({
      description:
        "Time the session expires unless it is refreshed or signed out first, in UTC.",
      example: "2026-12-07T08:15:00.000Z",
    }),
    current: z.boolean().openapi({
      description: "True for the session making this request.",
      example: false,
    }),
  })
  .openapi("ActiveSession", {
    description:
      "An unexpired sign-in session of a user, with the device it was created from.",
  });

export const activeSessionListSchema = z
  .object({
    sessions: z.array(activeSessionSchema).openapi({
      description:
        "The user's unexpired sessions. The session making the request comes first when it is in the list, then the others from most to least recently active.",
    }),
  })
  .openapi("ActiveSessionList", {
    description: "A user's unexpired sessions.",
  });

export const revokedSessionsSchema = z
  .object({
    revoked: z.number().int().openapi({
      description: "Number of sessions that were signed out.",
      example: 1,
    }),
  })
  .openapi("RevokedSessions", {
    description:
      "Result of signing out sessions. Signed-out sessions are deleted and their realtime connections closed.",
  });
