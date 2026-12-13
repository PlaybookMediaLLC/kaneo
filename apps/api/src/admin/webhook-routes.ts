import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import { requireUserSession } from "../utils/require-user-session";
import { adminAuditRequest } from "./audit/admin-audit-request";
import { requireInstancePermission } from "./roles/require-instance-permission";
import { createWebhook } from "./webhooks/create-webhook";
import { deleteWebhook } from "./webhooks/delete-webhook";
import { listWebhookDeliveries } from "./webhooks/list-webhook-deliveries";
import { listWebhooks } from "./webhooks/list-webhooks";
import { rotateWebhookSecret } from "./webhooks/rotate-webhook-secret";
import {
  deliverySchema,
  queuedSchema,
  webhookInput,
  webhookListSchema,
  webhookParam,
  webhookSchema,
  webhookSecretSchema,
} from "./webhooks/schema";
import { testWebhook } from "./webhooks/test-webhook";
import { updateWebhook } from "./webhooks/update-webhook";

const common = {
  tags: ["Admin"],
  middleware: [
    requireUserSession,
    requireInstancePermission("instance:settings", "audit:read"),
  ],
};
const errors = {
  401: errorResponse("Authentication required"),
  403: errorResponse(
    "The caller lacks `instance:settings` or `audit:read` (code INSTANCE_PERMISSION_REQUIRED), or the request used an API key instead of a user session (code SESSION_REQUIRED)",
  ),
  404: errorResponse("No instance webhook has this ID"),
};
const body = {
  required: true,
  content: { "application/json": { schema: webhookInput } },
};
const description =
  "Requires both `instance:settings` and `audit:read` and a user session. API keys are rejected.";
const list = createRoute({
  ...common,
  method: "get",
  path: "/",
  operationId: "listInstanceWebhooks",
  summary: "List instance webhooks",
  description: `Lists the instance webhooks, newest first, without their signing secrets. Instance webhooks receive administrative audit log events. \`signingConfigured\` says whether webhooks can be created. ${description}`,
  responses: {
    ...errors,
    200: jsonResponse("Instance webhooks", webhookListSchema),
  },
});
const create = createRoute({
  ...common,
  method: "post",
  path: "/",
  operationId: "createInstanceWebhook",
  summary: "Create an instance webhook",
  description: `Creates a webhook that receives each new audit log entry in the selected categories as a signed JSON POST request, and returns its signing secret, which is shown only once. The URL must resolve to a public address and use HTTPS in production. Failed deliveries are retried up to 3 attempts in total. Recorded in the audit log as \`webhook.created\`. ${description}`,
  request: { body },
  responses: {
    ...errors,
    201: jsonResponse(
      "Created webhook and one-time secret",
      webhookSecretSchema,
    ),
    400: errorResponse(
      "Invalid body, or a URL that is not HTTPS in production, has credentials or a fragment, or does not resolve to a public address",
    ),
    409: errorResponse(
      "Signing secrets can't be stored because `NOTIFICATION_SECRET_ENCRYPTION_KEY` is not set",
    ),
  },
});
const update = createRoute({
  ...common,
  method: "put",
  path: "/{webhookId}",
  operationId: "updateInstanceWebhook",
  summary: "Update an instance webhook",
  description: `Replaces a webhook's URL, categories and enabled state. Disabling the webhook, or enabling a disabled one, fails the deliveries still queued from before. The signing secret does not change. Recorded in the audit log as \`webhook.updated\`. ${description}`,
  request: { params: webhookParam, body },
  responses: {
    ...errors,
    200: jsonResponse("Updated webhook", webhookSchema),
    400: errorResponse(
      "Invalid body, or a URL that is not HTTPS in production, has credentials or a fragment, or does not resolve to a public address",
    ),
  },
});
const remove = createRoute({
  ...common,
  method: "delete",
  path: "/{webhookId}",
  operationId: "deleteInstanceWebhook",
  summary: "Delete an instance webhook",
  description: `Deletes a webhook together with its queued and past deliveries. Recorded in the audit log as \`webhook.deleted\`. ${description}`,
  request: { params: webhookParam },
  responses: {
    ...errors,
    200: jsonResponse("Deleted webhook id", queuedSchema),
  },
});
const rotate = createRoute({
  ...common,
  method: "post",
  path: "/{webhookId}/rotate-secret",
  operationId: "rotateInstanceWebhookSecret",
  summary: "Rotate a webhook signing secret",
  description: `Replaces a webhook's signing secret and returns the new one, which is shown only once. Every delivery sent after the change, including queued ones, is signed with the new secret. Recorded in the audit log as \`webhook.secret_rotated\`. ${description}`,
  request: { params: webhookParam },
  responses: {
    ...errors,
    200: jsonResponse("Webhook and one-time secret", webhookSecretSchema),
    409: errorResponse(
      "Signing secrets can't be stored because `NOTIFICATION_SECRET_ENCRYPTION_KEY` is not set",
    ),
  },
});
const test = createRoute({
  ...common,
  method: "post",
  path: "/{webhookId}/test",
  operationId: "testInstanceWebhook",
  summary: "Queue a test webhook delivery",
  description: `Queues a \`webhook.test\` event for the webhook, whatever categories it has selected, and returns the delivery ID. Delivery happens in the background; check the delivery list for the result. ${description}`,
  request: { params: webhookParam },
  responses: {
    ...errors,
    202: jsonResponse("Queued delivery id", queuedSchema),
    409: errorResponse(
      "The webhook is disabled; enable it before sending a test",
    ),
  },
});
const history = createRoute({
  ...common,
  method: "get",
  path: "/{webhookId}/deliveries",
  operationId: "listInstanceWebhookDeliveries",
  summary: "List recent webhook deliveries",
  description: `Lists the webhook's 20 most recent deliveries, newest first, without payloads, URLs, secrets or response bodies. Only the newest 20 finished deliveries are kept. ${description}`,
  request: { params: webhookParam },
  responses: {
    ...errors,
    200: jsonResponse("Recent deliveries", z.array(deliverySchema)),
  },
});

export default apiRouter()
  .openapi(list, async (c) => c.json(await listWebhooks(), 200))
  .openapi(create, async (c) =>
    c.json(await createWebhook(c.req.valid("json"), adminAuditRequest(c)), 201),
  )
  .openapi(update, async (c) =>
    c.json(
      await updateWebhook(
        c.req.valid("param").webhookId,
        c.req.valid("json"),
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(remove, async (c) =>
    c.json(
      await deleteWebhook(c.req.valid("param").webhookId, adminAuditRequest(c)),
      200,
    ),
  )
  .openapi(rotate, async (c) =>
    c.json(
      await rotateWebhookSecret(
        c.req.valid("param").webhookId,
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(test, async (c) =>
    c.json(
      await testWebhook(c.req.valid("param").webhookId, adminAuditRequest(c)),
      202,
    ),
  )
  .openapi(history, async (c) =>
    c.json(await listWebhookDeliveries(c.req.valid("param").webhookId), 200),
  );
