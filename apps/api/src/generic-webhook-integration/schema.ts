import { genericWebhookEventToggles } from "../integrations/event-schemas";
import { z } from "../openapi";

const leadTimeMinutes = z.number().int().min(5).max(43_200).openapi({
  description:
    "Minutes before a task's due date that the `task.due_date_reminder` event is delivered, between 5 minutes and 30 days (43,200). Defaults to 1,440 (one day) on create; omit it on update to keep the current value.",
  example: 1440,
});

export const createWebhookBody = z.object({
  webhookUrl: z.string().min(1).openapi({
    description:
      "URL that receives each selected task event as a JSON POST request. It must use http or https, and its host must resolve to a public address unless the server is configured to allow private destinations. It is a credential: responses show it only masked.",
    example: "https://hooks.example.com/task-events",
  }),
  secret: z.string().optional().openapi({
    description:
      "Optional HMAC secret used to sign outgoing deliveries: each request then carries an `X-Kaneo-Signature` header with the hex-encoded HMAC-SHA256 of the raw body. Surrounding spaces are trimmed, and an empty secret is stored as unset. Responses show it only masked.",
    example: "example-signing-secret-not-real",
  }),
  events: genericWebhookEventToggles.optional().openapi({
    description: "Event toggles to set. Keys you omit use their default.",
  }),
  dueDateReminderLeadTimeMinutes: leadTimeMinutes.optional(),
});

export const updateWebhookBody = z.object({
  webhookUrl: z.string().optional().openapi({
    description:
      "New webhook URL. Omit it, or send an empty string, to keep the current URL.",
    example: "https://hooks.example.com/task-events",
  }),
  secret: z.string().nullable().optional().openapi({
    description:
      "New signing secret. Send null or an empty string to remove the signing secret so deliveries are unsigned; omit it to keep the current secret.",
    example: "example-signing-secret-not-real",
  }),
  isActive: z.boolean().optional().openapi({
    description:
      "Whether the webhook receives deliveries. Send `false` to pause it without losing its settings. Omit it to keep the current value.",
    example: true,
  }),
  events: genericWebhookEventToggles.optional().openapi({
    description:
      "Event toggles to change. Keys you omit keep their current value.",
  }),
  dueDateReminderLeadTimeMinutes: leadTimeMinutes.optional(),
});
