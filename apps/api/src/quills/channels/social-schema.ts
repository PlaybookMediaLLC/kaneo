// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { MESSAGING_CHANNELS } from "@quills/ai/channels";
import { nullableResponseTimestamp, z } from "../../openapi";
import { credentialText } from "../framework/integration-config";

export const messagingChannelParamSchema = z.object({
  channel: z.enum(MESSAGING_CHANNELS).openapi({
    description:
      "Social or messaging channel (`whatsapp`, `instagram`, `facebook_messenger`, `discord`, or `sms`).",
    example: "whatsapp",
  }),
});

export const messagingChannelItemSchema = z.object({
  accountId: z.string().nullable().openapi({
    description: "Channel account ID for this messaging connection, or null.",
  }),
  channel: z.enum(MESSAGING_CHANNELS).openapi({
    description: "Messaging channel identifier.",
    example: "whatsapp",
  }),
  configured: z.boolean().openapi({
    description: "Whether an integration record exists for this channel.",
    example: true,
  }),
  enabled: z.boolean().openapi({
    description:
      "Whether inbound and outbound delivery is enabled for this channel.",
    example: true,
  }),
  externalAccountId: z.string().nullable().openapi({
    description:
      "Provider account identifier (e.g. Twilio Account SID or WhatsApp phone number ID).",
    example: "102938475610293",
  }),
  phoneNumber: z.string().nullable().openapi({
    description: "Configured E.164 phone number for WhatsApp or SMS, or null.",
    example: "+14155550199",
  }),
  pageId: z.string().nullable().openapi({
    description:
      "Configured Meta Page or Instagram Business account ID, or null.",
    example: "987654321012345",
  }),
  guildId: z.string().nullable().openapi({
    description: "Configured Discord guild (server) ID, or null.",
    example: "123456789012345678",
  }),
  webhookUrl: z.string().nullable().openapi({
    description:
      "Signed inbound webhook path for this channel, or null until configured.",
    example:
      "/quills-public/signed/channels/meta/integration_01h455vb4pex5vsknk084sn02q/webhook",
  }),
  hasCredentials: z.boolean().openapi({
    description:
      "Whether sealed provider secrets exist. Decrypted secrets are never returned.",
    example: true,
  }),
  updatedAt: nullableResponseTimestamp.openapi({
    description: "Last configuration update timestamp, or null.",
  }),
});

export const messagingChannelListResponseSchema = z.object({
  items: z.array(messagingChannelItemSchema).openapi({
    description: "Status for all 5 social and messaging channels.",
  }),
});

export const upsertMessagingChannelBodySchema = z.object({
  enabled: z.boolean().default(true).openapi({
    description: "Whether this messaging channel is active.",
    example: true,
  }),
  externalAccountId: z.string().trim().max(120).nullable().optional().openapi({
    description:
      "Provider account identifier (Twilio Account SID, WhatsApp Phone Number ID, etc.).",
  }),
  phoneNumber: z.string().trim().max(40).nullable().optional().openapi({
    description: "E.164 phone number for SMS or WhatsApp.",
  }),
  pageId: z.string().trim().max(120).nullable().optional().openapi({
    description: "Meta Facebook Page or Instagram Business account ID.",
  }),
  guildId: z.string().trim().max(120).nullable().optional().openapi({
    description: "Discord server (guild) ID.",
  }),
  accessToken: z
    .string()
    .trim()
    .min(1)
    .max(1000)
    .regex(credentialText)
    .optional()
    .openapi({
      description:
        "Meta Graph API access token (sealed at rest; never returned).",
    }),
  appSecret: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .regex(credentialText)
    .optional()
    .openapi({
      description:
        "Meta App Secret used to verify X-Hub-Signature-256 (sealed at rest).",
    }),
  authToken: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .regex(credentialText)
    .optional()
    .openapi({
      description:
        "Twilio Auth Token for SMS webhooks and sends (sealed at rest).",
    }),
  botToken: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .regex(credentialText)
    .optional()
    .openapi({
      description: "Discord Bot Token for outbound replies (sealed at rest).",
    }),
  publicKey: z
    .string()
    .trim()
    .regex(/^[\da-f]{64}$/i, "Discord public key must be 64 hex characters")
    .optional()
    .openapi({
      description:
        "Discord Ed25519 application public key hex (sealed at rest).",
    }),
});

export const deleteMessagingChannelResponseSchema = z.object({
  channel: z
    .enum(MESSAGING_CHANNELS)
    .openapi({ description: "Disabled messaging channel." }),
  deleted: z
    .boolean()
    .openapi({ description: "Whether an existing connection was disabled." }),
  accountId: z.string().nullable().openapi({
    description: "Disabled channel account or integration ID, or null.",
  }),
});

export const socialIntegrationParamsSchema = z.object({
  integrationId: z.string().min(1).max(80).openapi({
    description: "Integration ID for the signed webhook.",
    example: "integration_01h455vb4pex5vsknk084sn02q",
  }),
});

export const socialWebhookAckSchema = z.object({
  received: z.boolean(),
  ingested: z.number().int().min(0),
  messageIds: z.array(z.string()),
});

const metaMediaObj = z
  .object({
    link: z.string().max(2000).optional(),
    url: z.string().max(2000).optional(),
    caption: z.string().max(4000).optional(),
  })
  .optional();

const metaWhatsappMessageSchema = z.object({
  id: z.string().max(200).optional(),
  from: z.string().max(120).optional(),
  timestamp: z.union([z.string().max(40), z.number()]).optional(),
  type: z.string().max(60).optional(),
  text: z.object({ body: z.string().max(10_000).optional() }).optional(),
  button: z.object({ text: z.string().max(2000).optional() }).optional(),
  interactive: z
    .object({
      button_reply: z
        .object({ title: z.string().max(2000).optional() })
        .optional(),
      list_reply: z
        .object({ title: z.string().max(2000).optional() })
        .optional(),
    })
    .optional(),
  image: metaMediaObj,
  document: metaMediaObj,
  audio: metaMediaObj,
  video: metaMediaObj,
  sticker: metaMediaObj,
});

const metaMessagingEventSchema = z.object({
  sender: z
    .object({
      id: z.string().max(120).optional(),
      name: z.string().max(200).optional(),
    })
    .optional(),
  recipient: z.object({ id: z.string().max(120).optional() }).optional(),
  timestamp: z.union([z.string().max(40), z.number()]).optional(),
  message: z
    .object({
      mid: z.string().max(200).optional(),
      text: z.string().max(10_000).optional(),
      is_echo: z.boolean().optional(),
      attachments: z
        .array(
          z.object({
            type: z.string().max(60).optional(),
            payload: z
              .object({ url: z.string().max(2000).optional() })
              .optional(),
          }),
        )
        .max(10)
        .optional(),
    })
    .optional(),
});

export const metaWebhookBodySchema = z.object({
  object: z.string().max(100).optional(),
  entry: z
    .array(
      z.object({
        id: z.string().max(120).optional(),
        time: z.number().optional(),
        changes: z
          .array(
            z.object({
              field: z.string().max(80).optional(),
              value: z
                .object({
                  contacts: z
                    .array(
                      z.object({
                        wa_id: z.string().max(120).optional(),
                        profile: z
                          .object({ name: z.string().max(200).optional() })
                          .optional(),
                      }),
                    )
                    .max(50)
                    .optional(),
                  messages: z
                    .array(metaWhatsappMessageSchema)
                    .max(50)
                    .optional(),
                })
                .optional(),
            }),
          )
          .max(50)
          .optional(),
        messaging: z.array(metaMessagingEventSchema).max(50).optional(),
      }),
    )
    .max(50)
    .optional(),
});

export const twilioSmsWebhookBodySchema = z.object({
  MessageSid: z.string().max(120).optional(),
  SmsMessageSid: z.string().max(120).optional(),
  SmsSid: z.string().max(120).optional(),
  From: z.string().max(120).optional(),
  To: z.string().max(120).optional(),
  Body: z.string().max(10_000).optional(),
  ProfileName: z.string().max(200).optional(),
  NumMedia: z.string().max(10).optional(),
  MediaUrl0: z.string().max(2000).optional(),
  MediaUrl1: z.string().max(2000).optional(),
  MediaUrl2: z.string().max(2000).optional(),
  MediaUrl3: z.string().max(2000).optional(),
  MediaUrl4: z.string().max(2000).optional(),
  Timestamp: z.string().max(80).optional(),
  DateSent: z.string().max(80).optional(),
});

const discordUserSchema = z
  .object({
    id: z.string().max(80).optional(),
    username: z.string().max(200).optional(),
    global_name: z.string().max(200).nullable().optional(),
  })
  .optional();

const discordOptionSchema = z.object({
  name: z.string().max(80).optional(),
  value: z.union([z.string().max(4000), z.number(), z.boolean()]).optional(),
});

export const discordInteractionBodySchema = z.object({
  type: z.number().int(),
  id: z.string().max(120).optional(),
  channel_id: z.string().max(120).optional(),
  channel: z.object({ id: z.string().max(120).optional() }).optional(),
  content: z.string().max(10_000).optional(),
  member: z
    .object({
      nick: z.string().max(200).nullable().optional(),
      user: discordUserSchema,
    })
    .optional(),
  user: discordUserSchema,
  author: discordUserSchema,
  data: z
    .object({
      name: z.string().max(120).optional(),
      custom_id: z.string().max(200).optional(),
      options: z
        .array(
          discordOptionSchema.extend({
            options: z.array(discordOptionSchema).max(25).optional(),
          }),
        )
        .max(25)
        .optional(),
      components: z
        .array(
          z.object({
            components: z
              .array(z.object({ value: z.string().max(4000).optional() }))
              .max(10)
              .optional(),
          }),
        )
        .max(10)
        .optional(),
    })
    .optional(),
});

export const discordInteractionResponseSchema = z.object({
  type: z.number().int(),
  data: z.object({ content: z.string() }).optional(),
  messageId: z.string().optional(),
});
