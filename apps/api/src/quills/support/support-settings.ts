import { HTTPException } from "hono/http-exception";
import {
  ackVariables,
  validateAckTemplate,
  ackNextOpening,
} from "./auto-ack-template";
import { eq } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import {
  parseBag,
  readSettingsKey,
  writeSettingsKey,
} from "../feedback/settings-json";
import { defineQuillsRoute } from "../framework/define-route";
import { resendInbound } from "../framework/signed";
import { normalizeEmailDomain } from "../framework/anti-spam";
import { readBlockedDomains, updateDomains } from "./email-domain-policy";
import { awayReplySchema, readAwayReply } from "./away-reply";

// Support settings stored in the workspace settings row: office hours, routing, email auto-ack and
// the spam filter. Each is one JSON key (or the spam-filter column), read with defaults for unset values.
// The email channel status reads the instance's mail configuration instead.

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const validZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};
export const officeHoursSchema = z.object({
  enabled: z.boolean().openapi({
    description:
      "Whether office hours are on. False means the team always counts as open, whatever the intervals say.",
    example: true,
  }),
  timezone: z
    .string()
    .min(1)
    .max(64)
    .refine(validZone, "Unknown IANA timezone")
    .openapi({
      description:
        "IANA time zone that the intervals and holidays are read in, up to 64 characters. Reads as `UTC` while office hours were never set.",
      example: "America/New_York",
    }),
  intervals: z
    .array(
      z
        .object({
          day: z.number().int().min(0).max(6).openapi({
            description:
              "Day of the week the interval starts on, from 0 (Sunday) to 6 (Saturday).",
            example: 1,
          }),
          start: z
            .string()
            .regex(HHMM, "Time must be HH:MM (24-hour)")
            .openapi({
              description:
                "Local opening time in 24-hour `HH:MM` form. The team is open from this minute on.",
              example: "09:00",
            }),
          end: z.string().regex(HHMM, "Time must be HH:MM (24-hour)").openapi({
            description:
              "Local closing time in 24-hour `HH:MM` form. The team is closed from this minute on. Must differ from `start`; an end before the start runs past midnight into the next day.",
            example: "17:30",
          }),
        })
        .refine((i) => i.start !== i.end, "Start and end must differ"),
    )
    .max(50)
    .openapi({
      description:
        "Weekly open intervals, up to 50. The team is open while any interval covers the current local time. With office hours on and no intervals, the team always counts as closed.",
    }),
  holidays: z
    .array(
      z.object({
        date: z.string().regex(DATE, "Date must be YYYY-MM-DD").openapi({
          description:
            "Date the team is closed all day, as `YYYY-MM-DD` in the office-hours time zone.",
          example: "2026-12-25",
        }),
        name: z.string().max(100).optional().openapi({
          description:
            "Label of the holiday, up to 100 characters. Absent when not set.",
          example: "Christmas Day",
        }),
        recurringAnnual: z.boolean().default(false).openapi({
          description:
            "Whether the holiday repeats on the same month and day every year. Defaults to false.",
          example: true,
        }),
      }),
    )
    .max(100)
    .default([])
    .openapi({
      description:
        "Days the team is closed, up to 100. They override the intervals. Defaults to an empty list.",
    }),
});
const OFFICE_HOURS_DEFAULT = {
  enabled: false,
  timezone: "UTC",
  intervals: [],
  holidays: [],
};

const getOfficeHours = defineQuillsRoute({
  method: "get",
  path: "/support/office-hours",
  operationId: "getQuillsOfficeHours",
  summary: "Get the workspace office hours",
  description:
    "Returns the workspace office hours. With `enabled` false the team always counts as open. Unset, or a stored schedule that no longer validates, reads as the default: off, `UTC`, no intervals and no holidays. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: officeHoursSchema,
  responseDescription: "The office hours",
  handler: async ({ db }) => {
    const parsed = officeHoursSchema.safeParse(
      await readSettingsKey(db, "metadata", "officeHours"),
    );
    return parsed.success ? parsed.data : OFFICE_HOURS_DEFAULT;
  },
});

const setOfficeHours = defineQuillsRoute({
  method: "put",
  path: "/support/office-hours",
  operationId: "setQuillsOfficeHours",
  summary: "Set the workspace office hours",
  description:
    "Replaces the workspace office hours and returns what was stored. The team availability that the widget and the portal show (`withinOfficeHours`, `nextOpenAt`) and the away reply follow these hours. Requires the `manage_settings` permission. Records a `settings.office_hours_updated` event.",
  action: "manage_settings",
  body: officeHoursSchema,
  response: officeHoursSchema,
  responseDescription: "The office hours",
  event: ({ workspaceId }) => ({
    type: "settings.office_hours_updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) =>
    writeSettingsKey(db, "metadata", "officeHours", () => ({
      enabled: body.enabled,
      timezone: body.timezone,
      intervals: body.intervals.map((i) => ({
        day: i.day,
        start: i.start,
        end: i.end,
      })),
      holidays: body.holidays.map((h) => ({
        date: h.date,
        ...(h.name !== undefined && { name: h.name }),
        recurringAnnual: h.recurringAnnual,
      })),
    })),
});

const routingSchema = z.object({
  enabled: z.boolean().openapi({
    description:
      "Whether automatic conversation routing is on. Reads as false until it is set.",
    example: false,
  }),
  strategy: z.literal("auto_assign_active").openapi({
    description:
      "Routing strategy. `auto_assign_active` (assign new conversations to active teammates) is the only value.",
    example: "auto_assign_active",
  }),
});
const enabledIn = (stored: unknown) =>
  !!stored &&
  typeof stored === "object" &&
  (stored as { enabled?: unknown }).enabled === true;

const getRouting = defineQuillsRoute({
  method: "get",
  path: "/support/routing",
  operationId: "getQuillsConversationRouting",
  summary: "Get the conversation routing settings",
  description:
    "Returns the conversation routing setting. A stored value without `enabled: true` reads as off. The setting is stored only: no routing job currently acts on it. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: routingSchema,
  responseDescription: "The routing settings",
  handler: async ({ db }) => ({
    enabled: enabledIn(
      await readSettingsKey(db, "metadata", "conversationRouting"),
    ),
    strategy: "auto_assign_active" as const,
  }),
});

const setRouting = defineQuillsRoute({
  method: "put",
  path: "/support/routing",
  operationId: "setQuillsConversationRouting",
  summary: "Set the conversation routing settings",
  description:
    "Turns conversation routing on or off and returns the stored setting. `strategy` must be `auto_assign_active`, the only strategy. The setting is stored only: no routing job currently acts on it. Requires the `manage_settings` permission. Records a `settings.conversation_routing_updated` event.",
  action: "manage_settings",
  body: routingSchema,
  response: routingSchema,
  responseDescription: "The routing settings",
  event: ({ workspaceId }) => ({
    type: "settings.conversation_routing_updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) =>
    writeSettingsKey(db, "metadata", "conversationRouting", () => ({
      enabled: body.enabled,
      strategy: "auto_assign_active" as const,
    })),
});

export const autoAckSchema = z.object({
  onlyOutsideOfficeHours: z.boolean().default(false).openapi({
    description:
      "Send only when the opening email arrived outside configured office hours.",
    example: false,
  }),
  cooldownHours: z.number().int().min(1).max(168).default(24).openapi({
    description:
      "Hours between acknowledgements to the same workspace address.",
    example: 24,
  }),
  subject: z.string().trim().max(200).nullable().default(null).openapi({
    description: "Custom subject, or null to reply to the original subject.",
    example: "Received {{conversation.reference}}",
  }),
  body: z.string().trim().max(2000).optional().openapi({
    description: "Plain-text template. Omit to keep existing copy.",
    example: "Hello {{customer.name}}, we received your message.",
  }),

  enabled: z.boolean().default(false).openapi({
    description:
      "Whether email auto-acknowledgement is on. Defaults to false. While on, a customer's email in an open email conversation can get an automatic acknowledgement email.",
    example: true,
  }),
  delaySeconds: z.number().int().min(0).max(600).default(30).openapi({
    description:
      "Seconds to wait after the customer's email arrives before sending, from 0 to 600. Defaults to 30. Nothing is sent if a teammate replies in the meantime.",
    example: 30,
  }),
  skipIfMedianUnderMinutes: z.number().int().min(0).max(60).default(5).openapi({
    description:
      "Threshold in minutes, from 0 to 60. Defaults to 5. Nothing is sent while the workspace's median first-response time over the last 30 days is below it. 0 never skips; with fewer than 3 answered conversations in that period, nothing is skipped either.",
    example: 5,
  }),
  includeWaitEstimate: z.boolean().default(true).openapi({
    description:
      "Whether the email states the estimated response time, a range based on first-response times over the last 30 days. Left out while there is too little data. Defaults to true.",
    example: true,
  }),
  includeKbSuggestions: z.boolean().default(true).openapi({
    description:
      "Whether the email lists up to 3 published help center articles that match the email's subject and text. Defaults to true.",
    example: true,
  }),
  maxPerConversation: z.number().int().min(1).max(5).default(3).openapi({
    description:
      "Legacy cap retained for compatibility. New conversations receive at most one acknowledgement.",
    example: 3,
  }),
  customMessage: z.string().trim().max(1000).optional().openapi({
    description:
      "Opening text of the email, up to 1,000 characters after trimming. Absent or blank: a standard thank-you line that names the workspace.",
    example:
      "Thanks for contacting Acme Support. We've got your message and will get back to you soon.",
  }),
});

function parseAutoAck(raw: unknown) {
  const parsed = autoAckSchema.safeParse(raw ?? { enabled: false });
  return parsed.success
    ? parsed.data
    : autoAckSchema.parse({ enabled: enabledIn(raw) });
}
export async function readEmailAutoAck(
  db: Parameters<typeof readSettingsKey>[0],
) {
  return parseAutoAck(await readSettingsKey(db, "metadata", "emailAutoAck"));
}
async function officeHoursEnabled(db: Parameters<typeof readSettingsKey>[0]) {
  const hours = officeHoursSchema.safeParse(
    await readSettingsKey(db, "metadata", "officeHours"),
  );
  return hours.success && hours.data.enabled;
}

const getAutoAck = defineQuillsRoute({
  method: "get",
  path: "/support/email-auto-ack",
  operationId: "getQuillsEmailAutoAck",
  summary: "Get the email auto-acknowledgement setting",
  description:
    "Returns the email auto-acknowledgement setting. Unset reads as off with the defaults. A stored value that no longer validates reads as the defaults, keeping only whether it was on. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: autoAckSchema.extend({
    variables: z.array(z.string()).openapi({
      description: "Supported template variable names.",
      example: ["workspace.name"],
    }),
    nextOpening: z.string().openapi({
      description:
        "Local next opening time for template previews. Empty if unavailable.",
      example: "Monday 09:00 (Europe/Paris)",
    }),
    officeHoursEnabled: z.boolean().openapi({
      description: "Whether this workspace has enabled office hours.",
      example: false,
    }),
  }),
  responseDescription: "The auto-acknowledgement setting",
  handler: async ({ db }) => {
    const hours = officeHoursSchema.safeParse(
      await readSettingsKey(db, "metadata", "officeHours"),
    );
    return {
      ...(await readEmailAutoAck(db)),
      variables: [...ackVariables],
      officeHoursEnabled: hours.success && hours.data.enabled,
      nextOpening: hours.success ? ackNextOpening(hours.data, new Date()) : "",
    };
  },
});

export const autoAckUpdateSchema = z.object({
  onlyOutsideOfficeHours: autoAckSchema.shape.onlyOutsideOfficeHours
    .removeDefault()
    .optional(),
  cooldownHours: autoAckSchema.shape.cooldownHours.removeDefault().optional(),
  subject: autoAckSchema.shape.subject.removeDefault().optional(),
  body: autoAckSchema.shape.body,
  enabled: z.boolean().openapi({
    description: "Whether email auto-acknowledgement is on. Required.",
    example: true,
  }),
  delaySeconds: z.number().int().min(0).max(600).optional().openapi({
    description:
      "Seconds to wait after the customer's email arrives before sending, from 0 to 600. Omit to keep the current value.",
    example: 60,
  }),
  skipIfMedianUnderMinutes: z.number().int().min(0).max(60).optional().openapi({
    description:
      "Median first-response time, in minutes from 0 to 60, under which nothing is sent. 0 never skips. Omit to keep the current value.",
    example: 5,
  }),
  includeWaitEstimate: z.boolean().optional().openapi({
    description:
      "Whether the email states the estimated response time. Omit to keep the current value.",
    example: true,
  }),
  includeKbSuggestions: z.boolean().optional().openapi({
    description:
      "Whether the email lists matching help center articles. Omit to keep the current value.",
    example: false,
  }),
  maxPerConversation: z.number().int().min(1).max(5).optional().openapi({
    description:
      "Legacy cap retained for compatibility. New conversations receive at most one acknowledgement.",
    example: 2,
  }),
  customMessage: z.string().trim().max(1000).optional().openapi({
    description:
      "Opening text of the email, up to 1,000 characters after trimming. Omit to keep the current text; send an empty string to go back to the standard line.",
    example:
      "Thanks for contacting Acme Support. We've got your message and will get back to you soon.",
  }),
});

function mergeAckSettings(
  stored: unknown,
  patch: z.output<typeof autoAckUpdateSchema>,
) {
  const current = parseAutoAck(stored);
  return autoAckSchema.parse({
    enabled: patch.enabled ?? current.enabled,
    delaySeconds: patch.delaySeconds ?? current.delaySeconds,
    skipIfMedianUnderMinutes:
      patch.skipIfMedianUnderMinutes ?? current.skipIfMedianUnderMinutes,
    includeWaitEstimate:
      patch.includeWaitEstimate ?? current.includeWaitEstimate,
    includeKbSuggestions:
      patch.includeKbSuggestions ?? current.includeKbSuggestions,
    maxPerConversation: patch.maxPerConversation ?? current.maxPerConversation,
    customMessage: patch.customMessage ?? current.customMessage,
    onlyOutsideOfficeHours:
      patch.onlyOutsideOfficeHours ?? current.onlyOutsideOfficeHours,
    cooldownHours: patch.cooldownHours ?? current.cooldownHours,
    body: patch.body ?? current.body,
    subject: patch.subject === undefined ? current.subject : patch.subject,
  });
}

const setAutoAck = defineQuillsRoute({
  method: "put",
  path: "/support/email-auto-ack",
  operationId: "setQuillsEmailAutoAck",
  summary: "Set the email auto-acknowledgement setting",
  description:
    "Updates the email auto-acknowledgement setting and returns the stored result. `enabled` is required; each omitted field keeps its current value. Only an opening customer email can trigger delivery, subject to office hours, staff replies, suppression and the address cooldown. Requires the `manage_settings` permission. Records a `settings.email_auto_ack_updated` event.",
  action: "manage_settings",
  errors: {
    422: "Invalid template variables, empty active body or outside-hours mode without office hours.",
  },
  body: autoAckUpdateSchema,
  response: autoAckSchema,
  responseDescription: "The auto-acknowledgement setting",
  event: ({ workspaceId }) => ({
    type: "settings.email_auto_ack_updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) => {
    const hours = await officeHoursEnabled(db);
    return writeSettingsKey(db, "metadata", "emailAutoAck", (stored) => {
      const merged = mergeAckSettings(stored, body);
      validateAckTemplate(merged.subject ?? "");
      if (merged.subject && /[\r\n]/.test(merged.subject))
        throw new HTTPException(422, {
          message: "The subject must fit on one line",
        });
      if (merged.body !== undefined) validateAckTemplate(merged.body);
      if (merged.enabled && merged.body === "")
        throw new HTTPException(422, { message: "Enter a message" });
      if (merged.onlyOutsideOfficeHours && !hours && merged.enabled)
        throw new HTTPException(422, { message: "Enable office hours first" });
      return merged;
    });
  },
});

const getAwayReply = defineQuillsRoute({
  method: "get",
  path: "/support/away-reply",
  operationId: "getQuillsAwayReply",
  summary: "Get the away reply",
  description:
    "Returns the away reply: the automatic answer to a customer who writes in a widget or portal conversation while no teammate is online or outside office hours. Unset, or a stored value that no longer validates, reads as the default: off, with a standard message. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: awayReplySchema,
  responseDescription: "The away reply",
  handler: async ({ db }) => readAwayReply(db),
});

const setAwayReply = defineQuillsRoute({
  method: "put",
  path: "/support/away-reply",
  operationId: "setQuillsAwayReply",
  summary: "Set the away reply",
  description:
    "Replaces the away reply and returns it. While enabled, a customer message in a widget or portal conversation gets this answer as a system notice when no teammate is online or it is outside office hours, at most once every 12 hours per conversation. A new conversation closed as spam gets none. Requires the `manage_settings` permission. Records a `settings.away_reply_updated` event.",
  action: "manage_settings",
  body: awayReplySchema,
  response: awayReplySchema,
  responseDescription: "The away reply",
  event: ({ workspaceId }) => ({
    type: "settings.away_reply_updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) =>
    writeSettingsKey(db, "metadata", "awayReply", () => ({
      enabled: body.enabled,
      message: body.message,
    })),
});

const MAX_TRUSTED = 500;
/** Lower case, trimmed, and an address or a domain (optionally `@domain`); anything else is dropped. */
const trusted = (raw: unknown) => {
  if (typeof raw !== "string") return null;
  const entry = raw.trim().toLowerCase();
  if (!entry || entry.length > 320 || /\s/.test(entry)) return null;
  const bare = entry.startsWith("@") ? entry.slice(1) : entry;
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(bare) ||
    /^[a-z0-9.-]+\.[a-z]{2,}$/.test(bare)
    ? entry
    : null;
};
const normalize = (entries: unknown[]) =>
  [
    ...new Set(entries.map(trusted).filter((e): e is string => e !== null)),
  ].slice(0, MAX_TRUSTED);
const domainEntry = z
  .string()
  .trim()
  .min(1)
  .max(253)
  .refine(
    (value) => Boolean(normalizeEmailDomain(value)),
    "Enter a valid domain",
  );
const spamSchema = z.object({
  blockedDomains: z
    .array(z.string())
    .max(500)
    .openapi({
      description:
        "Domains suppressed for inbound email including their subdomains. Sending domains are protected.",
      example: ["spam.example"],
    }),
  trustedSenders: z.array(z.string()).openapi({
    description:
      "Trusted senders, up to 500: lower-case email addresses (`jane@example.com`) or domains (`example.com`). A new conversation from a trusted sender skips the spam check.",
    example: ["example.com", "billing@example.org"],
  }),
  aiClassifier: z.boolean().openapi({
    description:
      "Whether new conversations go to the AI spam classifier. Reads as true until it is set. The setting is stored only: no AI classifier currently acts on it.",
    example: true,
  }),
});
const readSpam = (text: string | null) => {
  const bag = parseBag(text) ?? {};
  return {
    blockedDomains: readBlockedDomains(bag.blockedDomains),
    trustedSenders: Array.isArray(bag.trustedSenders)
      ? normalize(bag.trustedSenders)
      : [],
    aiClassifier:
      typeof bag.aiClassifier === "boolean" ? bag.aiClassifier : true,
  };
};

const getSpam = defineQuillsRoute({
  method: "get",
  path: "/support/spam-filter",
  operationId: "getQuillsSpamFilterConfig",
  summary: "Get the spam filter settings",
  description:
    "Returns the inbound spam filter settings. Stored entries that are not an address or a domain are left out. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: spamSchema,
  responseDescription: "The spam filter settings",
  handler: async ({ db }) => {
    const [row] = await db
      .select({ text: settings.spamFilterConfig })
      .from(settings);
    return readSpam(row?.text ?? null);
  },
});

const setSpam = defineQuillsRoute({
  method: "patch",
  path: "/support/spam-filter",
  operationId: "updateQuillsSpamFilterConfig",
  summary: "Update the spam filter settings",
  description:
    "Updates the inbound spam filter settings and returns the stored result. Send at least one field; an omitted field keeps its value. `trustedSenders` replaces the whole list. A new email, widget or portal conversation from a trusted sender skips the heuristic spam check that would otherwise close it as spam. Requires the `manage_settings` permission. Records a `settings.spam_filter_updated` event.",
  action: "manage_settings",
  body: z
    .object({
      blockedDomains: z
        .array(domainEntry)
        .max(500)
        .optional()
        .openapi({
          description:
            "Replace blocked email domains, including subdomains. Empty clears all blocks.",
          example: ["spam.example"],
        }),
      blockDomain: domainEntry.optional().openapi({
        description:
          "Add a single email domain without replacing other domains. Mutually exclusive with blockedDomains.",
        example: "spam.example",
      }),
      trustedSenders: z
        .array(z.string().max(320))
        .max(MAX_TRUSTED)
        .optional()
        .openapi({
          description:
            "Full replacement list of trusted senders: email addresses or domains, up to 500 entries of up to 320 characters each. Entries are trimmed, lower-cased and de-duplicated; an entry that is neither an address nor a domain is dropped without an error. Omit to keep the current list.",
          example: ["example.com", "billing@example.org"],
        }),
      aiClassifier: z.boolean().optional().openapi({
        description:
          "Whether new conversations go to the AI spam classifier. Omit to keep the current value.",
        example: false,
      }),
    })
    .refine(
      (b) => Object.values(b).some((v) => v !== undefined),
      "Send at least one field",
    )
    .refine(
      (b) => !b.blockedDomains || !b.blockDomain,
      "Choose one domain update",
    ),
  response: spamSchema,
  responseDescription: "The spam filter settings",
  event: ({ workspaceId }) => ({
    type: "settings.spam_filter_updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) => {
    const [row] = await db
      .select({ id: settings.id, text: settings.spamFilterConfig })
      .from(settings)
      .for("update");
    if (!row) throw new Error("Albus workspace was not initialized");
    const current = readSpam(row.text);
    const next = {
      blockedDomains: await updateDomains(db, current.blockedDomains, body),
      trustedSenders: body.trustedSenders
        ? normalize(body.trustedSenders)
        : current.trustedSenders,
      aiClassifier: body.aiClassifier ?? current.aiClassifier,
    };
    await db
      .update(settings)
      .set({ spamFilterConfig: JSON.stringify(next) })
      .where(eq(settings.id, row.id));
    return next;
  },
});

const set = (name: string) => Boolean(process.env[name]?.trim());

/**
 * The outbound mail provider, by the rules of `@kaneo/email/quills/provider#resolveEmailProvider`
 * (a route module may not import the mail package). Null when more than one is configured: the
 * mail worker then refuses to send. support-settings.test.ts checks both against each other.
 */
export function outboundProvider():
  | "ses"
  | "smtp"
  | "resend"
  | "console"
  | null {
  const found: ("ses" | "smtp" | "resend")[] = [];
  if (set("EMAIL_SES_ACCESS_KEY_ID") && set("EMAIL_SES_SECRET_ACCESS_KEY"))
    found.push("ses");
  if (set("EMAIL_SMTP_HOST")) found.push("smtp");
  const inboundOnly =
    process.env.EMAIL_INBOUND_PROVIDER?.trim().toLowerCase() === "resend";
  if (
    (set("EMAIL_RESEND_API_KEY") || set("RESEND_API_KEY")) &&
    !(inboundOnly && found.length)
  )
    found.push("resend");
  if (found.length > 1) return null;
  return found[0] ?? "console";
}

const emailStatus = defineQuillsRoute({
  method: "get",
  path: "/support/email-channel/status",
  operationId: "getQuillsEmailChannelStatus",
  summary: "Get the status of the instance's email transport",
  description:
    "Returns the instance's email transport status, read from its mail configuration. Names only, never a credential. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    provider: z.enum(["ses", "smtp", "resend", "console"]).nullable().openapi({
      description:
        "Outbound mail provider. `ses`: Amazon SES; `smtp`: an SMTP server; `resend`: Resend; `console`: none, mail is only logged. Null when more than one is configured; outbound mail is then not sent.",
      example: "smtp",
    }),
    fromAddress: z.string().nullable().openapi({
      description:
        "Default sender address configured for outbound mail. Null when not set.",
      example: "support@example.com",
    }),
    inboundConfigured: z.boolean().openapi({
      description: "Whether the inbound mail route accepts deliveries.",
      example: true,
    }),
    inboundDomain: z.string().nullable().openapi({
      description:
        "Lower-case domain configured for inbound support mail. Null when not set.",
      example: "inbound.example.com",
    }),
  }),
  responseDescription: "The email transport status",
  handler: async () => ({
    provider: outboundProvider(),
    fromAddress: process.env.EMAIL_FROM?.trim() || null,
    inboundConfigured: !resendInbound.disabled?.(),
    inboundDomain:
      process.env.EMAIL_INBOUND_DOMAIN?.trim().toLowerCase() || null,
  }),
});

export const undoSendSchema = z.object({
  enabled: z.boolean().openapi({
    description:
      "Whether undo send is on. Off by default. While on, a customer reply sent without its own delay or schedule is held for `delaySeconds` before it goes out, so it can still be undone.",
    example: true,
  }),
  delaySeconds: z.number().int().min(5).max(30).openapi({
    description:
      "Seconds a customer reply is held before it sends, from 5 to 30. Defaults to 10.",
    example: 10,
  }),
});
export const UNDO_SEND_DEFAULT = {
  enabled: false,
  delaySeconds: 10,
} as const;

export async function readUndoSend(db: Parameters<typeof readSettingsKey>[0]) {
  const parsed = undoSendSchema.safeParse(
    await readSettingsKey(db, "metadata", "undoSend"),
  );
  return parsed.success ? parsed.data : { ...UNDO_SEND_DEFAULT };
}

const getUndoSend = defineQuillsRoute({
  method: "get",
  path: "/support/undo-send",
  operationId: "getQuillsUndoSendSettings",
  summary: "Get the workspace undo-send delay setting for customer replies",
  description:
    "Returns the workspace's undo-send setting. When enabled, customer replies are held for 5–30 seconds before sending so teammates can undo mistakes. Any teammate can read it so the composer knows the active window. Unset or invalid stored values read as the default: off, 10 seconds. Requires the `read` permission.",
  action: "read",
  response: undoSendSchema,
  responseDescription: "The undo-send settings",
  handler: ({ db }) => readUndoSend(db),
});

const setUndoSend = defineQuillsRoute({
  method: "put",
  path: "/support/undo-send",
  operationId: "setQuillsUndoSendSettings",
  summary: "Configure the workspace undo-send delay (5–30 seconds)",
  description:
    "Replaces the undo-send setting and returns it. While on, a customer reply in a conversation or ticket that sets neither `delaySeconds` nor `scheduledAt` is held for this many seconds before it sends; a reply with `delaySeconds: 0` sends at once. Requires the `manage_settings` permission. Records a `settings.undo_send_updated` event.",
  action: "manage_settings",
  body: undoSendSchema,
  response: undoSendSchema,
  responseDescription: "The updated undo-send settings",
  event: ({ workspaceId }) => ({
    type: "settings.undo_send_updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) =>
    writeSettingsKey(db, "metadata", "undoSend", () => ({
      enabled: body.enabled,
      delaySeconds: body.delaySeconds,
    })),
});

export const reopenPolicySchema = z.object({
  mode: z
    .enum(["always", "within_days", "never_link_new"])
    .default("within_days")
    .openapi({
      description:
        "What a customer's reply to a closed conversation does. `always`: reopens it; `within_days`: reopens it if it closed less than `windowDays` ago, otherwise starts a new follow-up conversation; `never_link_new`: always starts a new follow-up conversation. Defaults to `within_days`.",
      example: "within_days",
    }),
  windowDays: z.number().int().min(1).max(90).default(14).openapi({
    description:
      "Days after closing during which a customer's reply reopens the conversation, in `within_days` mode. From 1 to 90; defaults to 14.",
    example: 14,
  }),
  autoCloseAfterDays: z.number().int().min(1).max(30).default(5).openapi({
    description:
      "Days between a teammate offering a solution and the conversation closing quietly, for an offer that doesn't set its own. From 1 to 30; defaults to 5.",
    example: 5,
  }),
  reminderBeforeCloseHours: z
    .number()
    .int()
    .min(6)
    .max(72)
    .default(24)
    .openapi({
      description:
        "Hours before the quiet close when the customer gets one reminder message. From 6 to 72; defaults to 24.",
      example: 24,
    }),
});

export async function readReopenPolicy(
  db: Parameters<typeof readSettingsKey>[0],
) {
  const parsed = reopenPolicySchema.safeParse(
    (await readSettingsKey(db, "metadata", "reopenPolicy")) ?? {},
  );
  return parsed.success
    ? parsed.data
    : {
        mode: "within_days" as const,
        windowDays: 14,
        autoCloseAfterDays: 5,
        reminderBeforeCloseHours: 24,
      };
}

const getReopenPolicy = defineQuillsRoute({
  method: "get",
  path: "/support/reopen-policy",
  operationId: "getQuillsReopenPolicy",
  summary: "Get the ticket/conversation reopen & quiet auto-close policy",
  description:
    "Returns the reopen and quiet auto-close policy. Unset or invalid stored values read as the defaults. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: reopenPolicySchema,
  responseDescription: "The reopen policy",
  handler: ({ db }) => readReopenPolicy(db),
});

const setReopenPolicy = defineQuillsRoute({
  method: "put",
  path: "/support/reopen-policy",
  operationId: "setQuillsReopenPolicy",
  summary:
    "Configure the reopen and solution-offered quiet auto-close policy (#311)",
  description:
    "Replaces the reopen and quiet auto-close policy and returns it; omitted fields take their defaults. The policy decides whether a customer's reply to a closed conversation, by email or in the widget or portal, reopens it or starts a follow-up conversation. It also times the quiet close of a conversation where a teammate offered a solution: one reminder `reminderBeforeCloseHours` before, then the conversation closes as resolved, unless a required attribute is missing. Requires the `manage_settings` permission. Records a `settings.reopen_policy_updated` event.",
  action: "manage_settings",
  body: reopenPolicySchema,
  response: reopenPolicySchema,
  responseDescription: "The updated reopen policy",
  event: ({ workspaceId }) => ({
    type: "settings.reopen_policy_updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) =>
    writeSettingsKey(db, "metadata", "reopenPolicy", () => body),
});

export const csatSettingsSchema = z.object({
  enabled: z.boolean().default(true).openapi({
    description:
      "Whether customers get a rating request email when their email conversation closes. Defaults to true.",
    example: true,
  }),
  samplingRate: z.number().int().min(0).max(100).default(100).openapi({
    description:
      "Percentage of eligible closed conversations whose customer is asked, from 0 to 100. The choice is fixed per conversation. Defaults to 100.",
    example: 50,
  }),
  cooldownDays: z.number().int().min(0).max(90).default(14).openapi({
    description:
      "Minimum days between two rating requests to the same customer, from 0 to 90. 0 turns the cooldown off. Defaults to 14.",
    example: 14,
  }),
  delayMinutes: z.number().int().min(0).max(1440).default(15).openapi({
    description:
      "Minutes after the conversation closes before the rating request is sent, from 0 to 1,440. Defaults to 15.",
    example: 15,
  }),
  excludeTrivialUnderMessages: z
    .number()
    .int()
    .min(0)
    .max(10)
    .default(2)
    .openapi({
      description:
        "Minimum number of sent, customer-visible messages, system notices not counted, that a conversation needs before its customer is asked. From 0 to 10; 0 asks regardless. Defaults to 2.",
      example: 2,
    }),
  lowScoreThreshold: z.number().int().min(1).max(3).default(2).openapi({
    description:
      "Highest rating on the 1 to 5 scale that counts as low, from 1 to 3. Defaults to 2.",
    example: 2,
  }),
  autoCreateFollowUpOnLow: z.boolean().default(true).openapi({
    description:
      "Whether a customer's first low rating creates a high-priority back-office follow-up ticket, assigned to the conversation's teammate and team. Test customers never get one. Defaults to true.",
    example: true,
  }),
});

export async function readCsatSettings(
  db: Parameters<typeof readSettingsKey>[0],
) {
  const parsed = csatSettingsSchema.safeParse(
    (await readSettingsKey(db, "metadata", "csatSettings")) ?? {},
  );
  return parsed.success
    ? parsed.data
    : {
        enabled: true,
        samplingRate: 100,
        cooldownDays: 14,
        delayMinutes: 15,
        excludeTrivialUnderMessages: 2,
        lowScoreThreshold: 2,
        autoCreateFollowUpOnLow: true,
      };
}

const getCsatSettings = defineQuillsRoute({
  method: "get",
  path: "/support/csat-settings",
  operationId: "getQuillsCsatSettings",
  summary:
    "Get the workspace CSAT survey rules (sampling, cooldown, follow-up)",
  description:
    "Returns the CSAT survey rules. Unset or invalid stored values read as the defaults. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: csatSettingsSchema,
  responseDescription: "The CSAT settings",
  handler: ({ db }) => readCsatSettings(db),
});

const setCsatSettings = defineQuillsRoute({
  method: "put",
  path: "/support/csat-settings",
  operationId: "setQuillsCsatSettings",
  summary:
    "Configure CSAT survey sampling, per-customer cooldown, delay, and low-score follow-up (#312)",
  description:
    "Replaces the CSAT survey rules and returns them; omitted fields take their defaults. When an email conversation closes, unless the customer closed it, the customer gets one rating request email after `delayMinutes` if the conversation isn't spam or already rated, is sampled in, has enough messages, and the customer is past the cooldown. Requires the `manage_settings` permission. Records a `settings.csat_updated` event.",
  action: "manage_settings",
  body: csatSettingsSchema,
  response: csatSettingsSchema,
  responseDescription: "The updated CSAT settings",
  event: ({ workspaceId }) => ({
    type: "settings.csat_updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) =>
    writeSettingsKey(db, "metadata", "csatSettings", () => body),
});

/** Teammate routes for support settings. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getOfficeHours)
  .openapi(...setOfficeHours)
  .openapi(...getRouting)
  .openapi(...setRouting)
  .openapi(...getAutoAck)
  .openapi(...setAutoAck)
  .openapi(...getAwayReply)
  .openapi(...setAwayReply)
  .openapi(...getSpam)
  .openapi(...setSpam)
  .openapi(...getUndoSend)
  .openapi(...setUndoSend)
  .openapi(...getReopenPolicy)
  .openapi(...setReopenPolicy)
  .openapi(...getCsatSettings)
  .openapi(...setCsatSettings)
  .openapi(...emailStatus);
