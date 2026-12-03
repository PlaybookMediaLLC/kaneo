// Params and response schemas of the request magic-link routes, with their OpenAPI descriptions and examples.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  nullableResponseTimestamp,
  responseTimestamp,
  z,
} from "../../../openapi";
import {
  conversationMessages,
  conversations,
} from "../../../database/quills/schema/conversation";

const tokenDescription =
  "Signed request-link token from a support email or a link a teammate created, 20 to 512 characters. It names one conversation and its customer, belongs to this workspace, and works until it expires or a teammate revokes it.";
const tokenExample =
  "rl1.ZmFrZS1yZXF1ZXN0LWxpbmstcGF5bG9hZA.ZmFrZS1zaWduYXR1cmU";

export const tokenParams = z.object({
  token: z.string().min(20).max(512).openapi({
    description: tokenDescription,
    example: tokenExample,
  }),
});

export const linkFileParams = z.object({
  token: z.string().min(20).max(512).openapi({
    description: tokenDescription,
    example: tokenExample,
  }),
  fileId: flexibleToTypeIdSchema("file").openapi({
    description:
      "File ID, from a message's `attachments[].fileId`. Accepts the TypeID or its UUID.",
    example: "file_01m8rzbs0tfk1asn0bv9at97rj",
  }),
});
export const magicLinkMessageSchema = z
  .object({
    id: z.string().openapi({
      description: "Message ID.",
      example: "conversation_msg_01m8rzbs0tfk1asn07n6kkzr8g",
    }),
    fromVisitor: z.boolean().openapi({
      description: "Whether the customer wrote the message.",
      example: false,
    }),
    senderType: z.enum(conversationMessages.senderType.enumValues).openapi({
      description:
        "Who wrote the message. `visitor`: the customer; `agent`: a teammate or the AI assistant; `system`: an automatic notice.",
      example: "agent",
    }),
    authorName: z.string().nullable().openapi({
      description:
        "Display name of the author. Null when none is known, for example for a notice.",
      example: "Dana Whitfield",
    }),
    content: z.string().openapi({
      description: "Message text, as plain text.",
      example:
        "I've reset the password on the account. Please try signing in again.",
    }),
    attachments: z
      .array(
        z.object({
          fileId: z.string().nullable().openapi({
            description:
              "ID of the file. Null for older attachments and inline images that have no file record; those can't be downloaded.",
            example: "file_01m8rzbs0tfk1asn0bv9at97rj",
          }),
          name: z.string().openapi({
            description: "File name.",
            example: "invoice-2026-03.pdf",
          }),
          contentType: z.string().openapi({
            description: "MIME type of the file.",
            example: "application/pdf",
          }),
          size: z.number().openapi({
            description: "File size in bytes.",
            example: 48213,
          }),
          inline: z.boolean().optional().openapi({
            description:
              "Whether the file is shown inside the message body, such as an image in an email. Absent when not set.",
            example: false,
          }),
          downloadPath: z.string().nullable().openapi({
            description:
              "Path of this attachment's download route under this link (`GET .../request-link/{token}/files/{fileId}`), relative to the API origin. Null when `fileId` is null.",
          }),
        }),
      )
      .openapi({
        description:
          "Files attached to the message, in the order they were attached.",
      }),
    createdAt: responseTimestamp.openapi({
      description: "Time the message was written, in ISO 8601 UTC.",
      example: "2026-03-14T09:26:53.000Z",
    }),
  })
  .openapi({
    description: "A customer-visible message of the linked conversation.",
  });

export const magicLinkViewSchema = z.object({
  workspaceName: z.string().openapi({
    description: "Name of the workspace, or `Support` when none is set.",
    example: "Acme Support",
  }),
  conversation: z
    .object({
      id: z.string().openapi({
        description: "Conversation ID.",
        example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
      }),
      subject: z.string().nullable().openapi({
        description: "Subject of the conversation. Null when it has none.",
        example: "I can't sign in after resetting my password",
      }),
      status: z.enum(conversations.status.enumValues).openapi({
        description:
          "Status of the conversation. `open`: active; `snoozed`: a teammate set it aside until later; `closed`: ended.",
        example: "open",
      }),
      createdAt: responseTimestamp.openapi({
        description: "Time the conversation was created, in ISO 8601 UTC.",
        example: "2026-03-14T09:02:11.000Z",
      }),
      updatedAt: nullableResponseTimestamp.openapi({
        description:
          "Time the conversation last changed, in ISO 8601 UTC. Null when it hasn't changed since it was created.",
        example: "2026-03-14T09:26:53.000Z",
      }),
    })
    .openapi({ description: "The conversation the link names." }),
  messages: z.array(magicLinkMessageSchema).openapi({
    description:
      "Customer-visible messages of the conversation, oldest first, up to the first 200.",
  }),
});
