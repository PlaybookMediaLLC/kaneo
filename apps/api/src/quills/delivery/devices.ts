import { and, eq } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { pushDevices } from "../../database/quills/schema/push-devices";
import { hashToken } from "../framework/audience";
import { defineQuillsRoute } from "../framework/define-route";
import { encryptOptionalSecret } from "../framework/webhook-config";

// The caller's mobile push devices (the source's /api/devices). The source accepts only a
// teammate's dashboard session, so these are teammate routes, not customer routes. The token
// column holds the SHA-256 hash for dedupe; token_encrypted holds the AES-256-GCM ciphertext
// for outbound push delivery (#321).

const personal = { none: "The caller's own device; no shared record changes." };
const token = z.string().trim().min(1).max(4096).openapi({
  description:
    "Push registration token of the device from APNs (iOS) or FCM (Android), up to 4,096 characters. Surrounding whitespace is removed.",
  example: "fcm-registration-token-example-not-real",
});

const register = defineQuillsRoute({
  method: "post",
  path: "/devices",
  operationId: "registerQuillsPushDevice",
  summary: "Register the caller's push device",
  description:
    "Registers a mobile device's push token for the caller. Idempotent. A token already registered in the workspace, by anyone, moves to the caller with the new platform: holding the token proves the device. The token is stored as a SHA-256 hash for lookup and, when NOTIFICATION_SECRET_ENCRYPTION_KEY is set, encrypted with AES-256-GCM for delivery; without that key the device gets no push. When the server has a push gateway (PUSH_GATEWAY_URL), notifications that the caller wants by push go to each of their devices. Records no event, since it's the caller's own device. Requires the `read` permission.",
  action: "read",
  body: z.object({
    token,
    platform: z.enum(["ios", "android"]).openapi({
      description:
        "Platform of the device. `ios`: APNs token; `android`: FCM token.",
      example: "ios",
    }),
  }),
  response: z.object({
    registered: z.boolean().openapi({
      description: "Always `true` when the device was registered.",
      example: true,
    }),
  }),
  responseDescription: "The device is registered",
  event: personal,
  handler: async ({ db, actor, body }) => {
    const now = new Date();
    const tokenEncrypted = encryptOptionalSecret(body.token);
    await db
      .insert(pushDevices)
      .values({
        principalId: actor.principalId,
        token: hashToken(body.token),
        tokenEncrypted,
        platform: body.platform,
        lastSeenAt: now,
      })
      .onConflictDoUpdate({
        target: [pushDevices.workspaceId, pushDevices.token],
        set: {
          principalId: actor.principalId,
          tokenEncrypted,
          platform: body.platform,
          lastSeenAt: now,
        },
      });
    return { registered: true };
  },
});

const unregister = defineQuillsRoute({
  method: "delete",
  path: "/devices",
  operationId: "unregisterQuillsPushDevice",
  summary: "Unregister the caller's push device",
  description:
    "Removes the caller's registration of the token, so the device gets no more push notifications for the caller. A registration that belongs to someone else isn't touched. Idempotent. Records no event, since it's the caller's own device. Requires the `read` permission.",
  action: "read",
  body: z.object({ token }),
  response: z.object({
    changed: z.boolean().openapi({
      description:
        "Whether a registration was removed. False when the caller had no device with this token.",
      example: true,
    }),
  }),
  responseDescription: "Whether a device was removed",
  event: personal,
  handler: async ({ db, actor, body }) => ({
    changed:
      (
        await db
          .delete(pushDevices)
          .where(
            and(
              eq(pushDevices.token, hashToken(body.token)),
              eq(pushDevices.principalId, actor.principalId),
            ),
          )
          .returning({ id: pushDevices.id })
      ).length > 0,
  }),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...register)
  .openapi(...unregister);
