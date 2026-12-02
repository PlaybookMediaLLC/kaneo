import { z } from "../../openapi";

import { WEBHOOK_CATEGORIES } from "./categories";

const webhookId = z.string().openapi({
  description: "ID of the instance webhook.",
  example: "gnm03jdrqyti0vfrx300a17l",
});

export const webhookInput = z.object({
  url: z.url().max(2048).openapi({
    description:
      "URL that receives the deliveries as signed JSON POST requests. It must resolve to a public address, use HTTPS in production, and have no credentials or fragment.",
    example: "https://hooks.example.com/support/audit",
  }),
  categories: z
    .array(z.enum(WEBHOOK_CATEGORIES))
    .min(1)
    .max(WEBHOOK_CATEGORIES.length)
    .openapi({
      description:
        "Audit log categories to deliver, matched against the part of the action before the dot: `user`, `session`, `api_key`, `workspace`, `role`, `instance`, `email` or `webhook`. Duplicates are removed.",
      example: ["user", "workspace"],
    }),
  enabled: z.boolean().openapi({
    description:
      "Whether the webhook receives deliveries. Disabling it fails its queued deliveries.",
    example: true,
  }),
});
export type WebhookInput = z.infer<typeof webhookInput>;
export const webhookParam = z.object({
  webhookId: z.string().min(1).openapi({
    description: "ID of the instance webhook.",
    example: "gnm03jdrqyti0vfrx300a17l",
  }),
});
export const webhookSchema = webhookInput
  .extend({
    id: webhookId,
    createdAt: z.iso.datetime().openapi({
      description: "Time the webhook was created, in UTC.",
      example: "2026-11-01T12:00:00.000Z",
    }),
  })
  .openapi("InstanceWebhook", {
    description:
      "An instance webhook that receives administrative audit events. The signing secret is not included.",
  });
export const webhookSecretSchema = z
  .object({
    webhook: webhookSchema,
    secret: z.string().openapi({
      description:
        "Signing secret, shown only in this response. Each delivery carries `x-kaneo-timestamp` and `x-kaneo-signature: sha256=<hex>`, the HMAC-SHA256 of `<timestamp>.<body>` with this secret.",
      example: "pK3v9QxW2mZr7tYb4nLs8dHf6jCa1eUo0gRi5wVy-Xs",
    }),
  })
  .openapi("InstanceWebhookSecret", {
    description: "A webhook and its signing secret.",
  });
export const webhookListSchema = z
  .object({
    webhooks: z.array(webhookSchema).openapi({
      description: "Instance webhooks, newest first.",
    }),
    signingConfigured: z.boolean().openapi({
      description:
        "Whether `NOTIFICATION_SECRET_ENCRYPTION_KEY` is set. Without it, webhooks can't be created and secrets can't be rotated.",
      example: true,
    }),
  })
  .openapi("InstanceWebhookList", { description: "The instance webhooks." });
export const deliverySchema = z
  .object({
    id: z.string().openapi({
      description:
        "ID of the delivery, also sent in the `x-kaneo-delivery` header.",
      example: "k2r9w0d4n8yq1ztc6mhs3vbe",
    }),
    action: z.string().openapi({
      description: "Audit action that was delivered, such as `user.created`.",
      example: "user.created",
    }),
    eventId: z.string().openapi({
      description:
        "ID of the audit log entry that was delivered, or of the generated test event.",
      example: "uytnprmbr8mey08ra7pb28qm",
    }),
    state: z.enum(["pending", "succeeded", "failed"]).openapi({
      description:
        "Delivery state. `pending`: queued or waiting for a retry. `succeeded`: the endpoint answered with a 2xx status. `failed`: no more attempts will be made.",
      example: "succeeded",
    }),
    attempts: z.number().int().openapi({
      description:
        "Number of sending attempts so far. A delivery is tried up to 3 times; network errors, timeouts and 408, 429 and 5xx responses are retried.",
      example: 1,
    }),
    statusCode: z.number().int().nullable().openapi({
      description:
        "HTTP status of the last attempt, or null when there was no response.",
      example: 200,
    }),
    errorCode: z.string().nullable().openapi({
      description:
        "Failure category of the last attempt, such as `network`, `timeout`, `http` or `disabled`, or null when it succeeded or has not run.",
      example: null,
    }),
    createdAt: z.iso.datetime().openapi({
      description: "Time the delivery was queued, in UTC.",
      example: "2026-11-30T14:22:05.000Z",
    }),
  })
  .openapi("InstanceWebhookDelivery", {
    description: "One delivery attempt record, without its payload.",
  });
export const queuedSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the deleted webhook or of the queued delivery.",
      example: "gnm03jdrqyti0vfrx300a17l",
    }),
  })
  .openapi("InstanceWebhookQueued", {
    description: "ID of the affected webhook or delivery.",
  });
