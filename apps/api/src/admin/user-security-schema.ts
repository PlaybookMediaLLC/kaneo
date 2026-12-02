import { z } from "../openapi";

const id = z.string().min(1).max(200);

const userId = id.openapi({
  description: "ID of the user.",
  example: "dvbh5d4ue1zvi3duyefsoqma",
});

export const adminUserParam = z.object({ userId });

export const adminUserSessionParam = z.object({
  userId,
  sessionId: id.openapi({
    description: "ID of the session to sign out.",
    example: "soermrtacx0z70uq94qjhn8o",
  }),
});

export const adminUserApiKeyParam = z.object({
  userId,
  apiKeyId: id.openapi({
    description: "ID of the API key to revoke.",
    example: "wu1eutp17e82v57sxvtkz4tg",
  }),
});

const isoTimestamp = z.string().openapi({ format: "date-time" });

export const adminApiKeySchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the API key.",
      example: "wu1eutp17e82v57sxvtkz4tg",
    }),
    name: z.string().nullable().openapi({
      description: "Name the owner gave the key, or null when unnamed.",
      example: "CI deploys",
    }),
    start: z.string().nullable().openapi({
      description:
        "The first characters of the key, kept for recognizing it. Null when not stored. The key itself and its hash are never returned.",
      example: "Xk3mQ9",
    }),
    enabled: z.boolean().openapi({
      description: "Whether the key can be used. Disabled keys are rejected.",
      example: true,
    }),
    createdAt: isoTimestamp.openapi({
      description: "Time the key was created, in UTC.",
      example: "2026-10-20T11:00:00.000Z",
    }),
    lastUsedAt: isoTimestamp.nullable().openapi({
      description:
        "Time of the key's last recorded request, in UTC, or null when it has not been used.",
      example: "2026-11-30T07:45:12.000Z",
    }),
    expiresAt: isoTimestamp.nullable().openapi({
      description:
        "Time the key stops working, in UTC, or null when it never expires.",
      example: null,
    }),
  })
  .openapi("AdminApiKey", {
    description: "Metadata of a user's API key, without the key itself.",
  });

export const adminApiKeyListSchema = z
  .object({
    apiKeys: z.array(adminApiKeySchema).openapi({
      description: "The user's API keys, newest first.",
    }),
  })
  .openapi("AdminApiKeyList", { description: "A user's API keys." });

export const adminRevokedApiKeySchema = z
  .object({
    revoked: z.number().int().openapi({
      description: "Number of API keys revoked. Always 1 on success.",
      example: 1,
    }),
  })
  .openapi("AdminRevokedApiKey", {
    description: "Result of revoking an API key.",
  });
