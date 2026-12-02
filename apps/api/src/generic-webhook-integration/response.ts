import { genericWebhookEventsSchema } from "../integrations/event-schemas";
import { responseTimestamp, z } from "../openapi";

// Credentials are only ever returned masked, with a boolean saying if each is set.
export const genericWebhookIntegrationSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the integration.",
      example: "rmj63dhunda6v4ufepcb35cq",
    }),
    projectId: z.string().openapi({
      description: "ID of the project the integration belongs to.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    webhookConfigured: z.boolean().openapi({
      description: "Whether a webhook URL is stored.",
      example: true,
    }),
    maskedWebhookUrl: z.string().nullable().openapi({
      description:
        "First and last four characters of the webhook URL joined by `…`, or `••••` when the URL has eight characters or fewer. Null when no URL is stored.",
      example: "http…ents",
    }),
    secretConfigured: z.boolean().openapi({
      description:
        "Whether a signing secret is stored, so deliveries carry an `X-Kaneo-Signature` header.",
      example: true,
    }),
    maskedSecret: z.string().nullable().openapi({
      description:
        "A preview of the HMAC signing secret used to sign outgoing deliveries: its first and last four characters joined by `…`, or `••••` when it has eight characters or fewer. Null when no secret is set.",
      example: "exam…real",
    }),
    events: genericWebhookEventsSchema,
    dueDateReminderLeadTimeMinutes: z.number().openapi({
      description:
        "How long before a due date the dueDateReminder event fires, in minutes. 1,440 (one day) when never set.",
      example: 1440,
    }),
    isActive: z.boolean().nullable().openapi({
      description:
        "Whether the webhook is turned on. Events are delivered only while it is `true`, the workspace is not archived and an administrator has not turned off the generic webhook provider. Null when no value was recorded.",
      example: true,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the integration was created, in UTC.",
      example: "2026-11-02T14:05:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description:
        "Time the integration was last changed, in UTC. Also moves when a delivery result is recorded.",
      example: "2026-11-20T09:30:00.000Z",
    }),
  })
  .openapi("GenericWebhookIntegration", {
    description:
      "A project's outgoing webhook. Each selected task event is sent as a JSON POST with `event`, `timestamp`, `integration`, `project`, `task`, `actor` and `data` fields. The URL and secret are credentials, so only masked forms are returned.",
  });
