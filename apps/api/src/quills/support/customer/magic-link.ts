import { and, asc, eq, gt, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
} from "../../../openapi";
import { principal, settings } from "../../../database/quills/schema/auth";
import {
  conversationMessages,
  conversations,
  requestAccessLinks,
} from "../../../database/quills/schema/conversation";
import { files } from "../../../database/quills/schema/files";
import { defineQuillsRoute, type Database } from "../../framework/define-route";
import { createDownload } from "../../framework/files";
import {
  hashRequestLinkToken,
  verifyRequestLinkToken,
} from "../../framework/request-magic-link";
import {
  customerVisible,
  messageText,
  preview,
  type ConversationId,
  type PrincipalId,
} from "./model";
import { reopened } from "../conversation-ops";

const invalidLink = () =>
  new HTTPException(404, {
    message: "This request link has expired or been revoked",
  });

const tokenDescription =
  "Signed request-link token from a support email or a link a teammate created, 20 to 512 characters. It names one conversation and its customer, belongs to this workspace, and works until it expires or a teammate revokes it.";
const tokenExample =
  "rl1.ZmFrZS1yZXF1ZXN0LWxpbmstcGF5bG9hZA.ZmFrZS1zaWduYXR1cmU";

const tokenParams = z.object({
  token: z.string().min(20).max(512).openapi({
    description: tokenDescription,
    example: tokenExample,
  }),
});

const linkFileParams = z.object({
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

async function resolveMagicLinkConversation(
  db: Database,
  workspaceId: string,
  token: string,
  lock = false,
) {
  const claims = verifyRequestLinkToken(token, workspaceId);
  if (!claims || claims.resourceType !== "conversation") {
    throw invalidLink();
  }
  const tokenHash = hashRequestLinkToken(token);
  const linkQuery = db
    .select()
    .from(requestAccessLinks)
    .where(
      and(
        eq(requestAccessLinks.tokenHash, tokenHash),
        eq(requestAccessLinks.resourceType, "conversation"),
        eq(requestAccessLinks.resourceId, claims.resourceId),
        eq(requestAccessLinks.principalId, claims.principalId as PrincipalId),
        isNull(requestAccessLinks.revokedAt),
        gt(requestAccessLinks.expiresAt, sql`now()`),
      ),
    )
    .limit(1);
  const [link] = await (lock ? linkQuery.for("update") : linkQuery);
  if (!link) throw invalidLink();

  const convQuery = db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.id, claims.resourceId as ConversationId),
        eq(conversations.visitorPrincipalId, claims.principalId as PrincipalId),
      ),
    )
    .limit(1);
  const [conversation] = await (lock ? convQuery.for("update") : convQuery);
  if (!conversation) throw invalidLink();

  const [visitor] = await db
    .select({ blockedAt: principal.blockedAt })
    .from(principal)
    .where(eq(principal.id, conversation.visitorPrincipalId))
    .limit(1);
  if (!visitor || visitor.blockedAt) throw invalidLink();

  return { link, conversation, claims };
}

const magicLinkMessageSchema = z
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

const magicLinkViewSchema = z.object({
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

/**
 * GET /quills-public/{workspace}/request-link/{token}
 * Read-only so email security scanners cannot invalidate or mutate anything.
 * Strictly returns ONLY the single bound conversation and its customer-visible sent messages.
 */
const getByMagicLink = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/request-link/{token}",
  operationId: "getQuillsRequestByMagicLink",
  summary: "Read a single support request via its signed magic link",
  description:
    "Returns the one conversation a request link names, with its customer-visible messages, for a customer without a portal account. Internal notes, scheduled or recalled messages and the customer's other requests never appear. Read-only, so an email link scanner can't use up or change anything. Anyone with the link may call it: the token is the credential. A token of another workspace, an expired or revoked link, or a blocked customer answers 404. The response is never cached. Limited to 60 attempts per minute per client IP address, failed ones included (429).",
  action: "read",
  cacheControl: "no-store",
  rateLimit: { limit: 60, windowSeconds: 60 },
  params: tokenParams,
  response: magicLinkViewSchema,
  responseDescription:
    "The bound conversation and its customer-visible messages",
  errors: {
    404: "Request link invalid, expired or revoked, or its customer is blocked",
  },
  handler: async ({ db, workspaceId, params }) => {
    const { conversation } = await resolveMagicLinkConversation(
      db,
      workspaceId,
      params.token,
    );
    const [ws] = await db
      .select({ name: settings.name })
      .from(settings)
      .limit(1);
    const rows = await db
      .select({
        id: conversationMessages.id,
        senderType: conversationMessages.senderType,
        content: conversationMessages.content,
        attachments: conversationMessages.attachments,
        createdAt: conversationMessages.createdAt,
        authorName: principal.displayName,
      })
      .from(conversationMessages)
      .leftJoin(principal, eq(principal.id, conversationMessages.principalId))
      .where(
        and(
          eq(conversationMessages.conversationId, conversation.id),
          customerVisible,
        ),
      )
      .orderBy(
        asc(conversationMessages.createdAt),
        asc(conversationMessages.id),
      )
      .limit(200);

    return {
      workspaceName: ws?.name ?? "Support",
      conversation: {
        id: conversation.id,
        subject: conversation.subject,
        status: conversation.status,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      },
      messages: rows.map((row) => ({
        id: row.id,
        fromVisitor: row.senderType === "visitor",
        senderType: row.senderType,
        authorName: row.authorName ?? null,
        content: row.content,
        attachments: (row.attachments ?? []).map((att) => ({
          fileId: att.fileId ?? null,
          name: att.name,
          contentType: att.contentType,
          size: att.size,
          inline: att.inline,
          downloadPath: att.fileId
            ? `/api/quills-public/${encodeURIComponent(workspaceId)}/request-link/${encodeURIComponent(params.token)}/files/${encodeURIComponent(att.fileId)}`
            : null,
        })),
        createdAt: row.createdAt,
      })),
    };
  },
});

const replyByMagicLink = defineQuillsRoute({
  audience: "public",
  method: "post",
  path: "/request-link/{token}/reply",
  operationId: "replyQuillsRequestByMagicLink",
  summary: "Reply to a single support request via its signed magic link",
  description:
    "Adds a reply from the customer to the one conversation a request link names, with no sign-in. The reply reopens a closed or snoozed conversation unless it ended as spam, and returns it to the team's inbox. Not idempotent: each call adds a message. Records a `message.created` event. Anyone with the link may call it: the token is the credential. A token of another workspace, an expired or revoked link, or a blocked customer answers 404. Limited to 20 attempts per 10 minutes per client IP address, failed ones included (429).",
  action: "create",
  rateLimit: { limit: 20, windowSeconds: 600 },
  params: tokenParams,
  body: z.object({ content: messageText }),
  response: z.object({
    message: magicLinkMessageSchema,
  }),
  responseDescription: "The created customer reply",
  errors: {
    404: "Request link invalid, expired or revoked, or its customer is blocked",
    429: "Too many replies from this IP address; try again later",
  },
  event: (_input, result, raw) => ({
    type: "message.created",
    entityType: "conversation_message",
    entityId: result.message.id,
    payload: {
      conversationId:
        (raw as { conversationId?: string } | null)?.conversationId ?? "",
    },
  }),
  handler: async ({ db, workspaceId, params, body }) => {
    const { link, conversation } = await resolveMagicLinkConversation(
      db,
      workspaceId,
      params.token,
      true,
    );
    const [message] = await db
      .insert(conversationMessages)
      .values({
        conversationId: conversation.id,
        principalId: conversation.visitorPrincipalId,
        senderType: "visitor",
        content: body.content,
        metadata: { source: "magic_link" },
      })
      .returning({
        id: conversationMessages.id,
        senderType: conversationMessages.senderType,
        content: conversationMessages.content,
        createdAt: conversationMessages.createdAt,
      });

    const reopen =
      conversation.status !== "open" && conversation.endReason !== "spam";
    const status = reopen ? ("open" as const) : conversation.status;
    await db
      .update(conversations)
      .set({
        ...(reopen && {
          status: "open" as const,
          snoozedUntil: null,
          resolvedAt: null,
          ...reopened(conversation, status),
        }),
        lastMessageAt: message!.createdAt,
        lastMessagePreview: preview(body.content),
        waitingSince: conversation.waitingSince ?? message!.createdAt,
        archivedAt: null,
        solutionOfferedAt: null,
        autoCloseAt: null,
        closeReminderSentAt: null,
        updatedAt: message!.createdAt,
      })
      .where(eq(conversations.id, conversation.id));

    await db
      .update(requestAccessLinks)
      .set({ lastOpenedAt: new Date() })
      .where(eq(requestAccessLinks.id, link.id));

    const [visitor] = await db
      .select({ displayName: principal.displayName })
      .from(principal)
      .where(eq(principal.id, conversation.visitorPrincipalId))
      .limit(1);

    return {
      conversationId: conversation.id,
      message: {
        id: message!.id,
        fromVisitor: true,
        senderType: message!.senderType,
        authorName: visitor?.displayName ?? null,
        content: message!.content,
        attachments: [],
        createdAt: message!.createdAt,
      },
    };
  },
});

const downloadMagicLinkFile = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/request-link/{token}/files/{fileId}",
  operationId: "downloadQuillsRequestLinkFile",
  summary: "Download an attachment from a magic-link request",
  description:
    "Redirects (302) to a short-lived signed download URL for a file attached to a customer-visible message of the conversation a request link names. Files of internal notes, of deleted messages and of other conversations answer 404. The URL opens images inline and downloads other files; the redirect itself isn't cached. Anyone with the link may call it: the token is the credential. Limited to 60 attempts per minute per client IP address, failed ones included (429).",
  action: "read",
  rateLimit: { limit: 60, windowSeconds: 60 },
  params: linkFileParams,
  response: z.object({
    storageKey: z.string(),
    name: z.string(),
    contentType: z.string(),
  }),
  responseDescription: "Redirect to a short-lived signed download URL",
  errors: {
    404: "File not found, or request link invalid, expired or revoked, or its customer is blocked",
  },
  handler: async ({ db, workspaceId, params }) => {
    const { conversation } = await resolveMagicLinkConversation(
      db,
      workspaceId,
      params.token,
    );
    const [row] = await db
      .select({
        storageKey: files.storageKey,
        name: files.name,
        contentType: files.contentType,
      })
      .from(files)
      .innerJoin(
        conversationMessages,
        eq(conversationMessages.id, files.messageId),
      )
      .where(
        and(
          eq(files.id, params.fileId as TypeId<"file">),
          isNull(files.deletedAt),
          eq(conversationMessages.conversationId, conversation.id),
          customerVisible,
        ),
      )
      .limit(1);
    if (!row) throw new HTTPException(404, { message: "File not found" });
    return row;
  },
  location: async (file) => {
    const dl = await createDownload(file);
    return { url: dl.downloadUrl, maxAge: 0 };
  },
});

export default apiRouter()
  .openapi(...getByMagicLink)
  .openapi(...replyByMagicLink)
  .openapi(...downloadMagicLinkFile);
