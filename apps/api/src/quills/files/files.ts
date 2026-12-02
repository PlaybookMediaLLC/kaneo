import { and, eq, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { files } from "../../database/quills/schema/files";
import { tickets } from "../../database/quills/schema/tickets";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  createDownload,
  filePurposes,
  holdVerifiedUpload,
  uploadedObject,
  verifyUpload,
  type VerifiedUpload,
} from "../framework/files";
import {
  assertTeamVisible,
  resolveAllowedTeamIds,
} from "../support/team-scope";

const file = z.object({
  id: z.string().openapi({
    description: "The file's ID",
    example: "file_01m8rxxee8esga9ve6f0hcvyc0",
  }),
  name: z.string().openapi({
    description: "The file name given at registration",
    example: "invoice-1042.pdf",
  }),
  contentType: z.string().openapi({
    description: "The MIME type of the stored object",
    example: "application/pdf",
  }),
  size: z.number().openapi({
    description: "The file size in bytes",
    example: 48213,
  }),
  family: z.string().openapi({
    description:
      "The file family, from the content type: image, video, audio, pdf, csv, text or other",
    example: "pdf",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the file was registered",
    example: "2026-11-30T14:05:00.000Z",
  }),
});
const fileFields = {
  id: files.id,
  name: files.name,
  contentType: files.contentType,
  size: files.size,
  family: files.family,
  createdAt: files.createdAt,
};
const fileParams = z.object({
  fileId: flexibleToTypeIdSchema("file").openapi({
    description: "The file's ID",
    example: "file_01m8rxxee8esga9ve6f0hcvyc0",
  }),
});
const notFound = {
  404: "No live file has this ID, or the caller's teams cannot see it",
};
const live = (fileId: z.output<typeof fileParams>["fileId"]) =>
  and(eq(files.id, fileId), isNull(files.deletedAt));

/** The family names the source's preview pipeline uses, from the stored content type. */
const family = (type: string) =>
  type.startsWith("image/")
    ? "image"
    : type.startsWith("video/")
      ? "video"
      : type.startsWith("audio/")
        ? "audio"
        : type === "application/pdf"
          ? "pdf"
          : type === "text/csv"
            ? "csv"
            : type.startsWith("text/")
              ? "text"
              : "other";

/** A registration: the uploaded object and the file's name. Shared with files/customer.ts. */
export const fileBody = uploadedObject.extend({
  name: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .regex(/^[^\\/\p{Cc}]+$/u, "Invalid file name")
    .openapi({
      description:
        "The file's display name, without slashes or control characters",
      example: "invoice-1042.pdf",
    }),
});
// `created` is false when a retry finds the file that an earlier request registered.
export const registeredFile = file.extend({
  created: z.boolean().openapi({
    description:
      "Whether this request registered the file. False when a retry found the file that an earlier request registered.",
    example: true,
  }),
});
export const registrationErrors = {
  404: "The key is not an upload of the caller, or the uploaded object is missing or does not match",
  409: "The file that registered this upload was removed",
};
export const fileEvent = (
  _input: unknown,
  result: z.output<typeof registeredFile>,
) =>
  result.created && {
    type: "file.created" as const,
    entityType: "file" as const,
    entityId: result.id,
  };

/** Registers a verified upload once; a retry for the same key returns the file of the first request. */
export async function registerFile(
  db: Database,
  upload: VerifiedUpload & { sha256: string },
  values: {
    name: string;
    declaredType: string;
    source: "agent" | "portal" | "visitor" | "email";
    uploadedById: TypeId<"principal"> | null;
  },
) {
  await holdVerifiedUpload(db, upload);
  const [row] = await db
    .insert(files)
    .values({
      ...values,
      storageKey: upload.key,
      contentType: upload.contentType,
      family: family(upload.contentType),
      size: upload.size,
      sha256: upload.sha256,
      // No preview job exists in Kaneo yet.
      previewStatus: "none",
    })
    .onConflictDoNothing()
    .returning(fileFields);
  if (row) return { ...row, created: true };
  const [existing] = await db
    .select(fileFields)
    .from(files)
    .where(and(eq(files.storageKey, upload.key), isNull(files.deletedAt)))
    .limit(1);
  if (!existing)
    throw new HTTPException(409, {
      message: "The file for this upload was removed",
    });
  return { ...existing, created: false };
}

const createFile = defineQuillsRoute({
  method: "post",
  path: "/files",
  operationId: "createQuillsFiles",
  summary: "Register an uploaded file",
  description:
    "Verifies an object uploaded with a URL from POST /files/uploads or POST /files/settings-uploads (assistant avatar) and registers it in the workspace's files. Idempotent per key: a retry returns the file of the first request with created false. A file of the `file` purpose that no reply or note attaches within a day is removed. Requires the `create` permission. Records a `file.created` event when the file is new.",
  action: "create",
  body: fileBody,
  response: registeredFile,
  responseDescription: "Registered file",
  errors: registrationErrors,
  load: ({ body, workspaceId }) =>
    verifyUpload(workspaceId, filePurposes, body, { digest: true }),
  event: fileEvent,
  handler: ({ db, actor, body, loaded }) =>
    registerFile(db, loaded, {
      name: body.name,
      declaredType: body.contentType,
      source: "agent",
      uploadedById: actor.principalId,
    }),
});

async function assertFileVisible(
  db: Database,
  row: {
    messageId: typeof files.$inferSelect.messageId;
    postId: typeof files.$inferSelect.postId;
    commentId: typeof files.$inferSelect.commentId;
    uploadedById: typeof files.$inferSelect.uploadedById;
  },
  actorPrincipalId: string,
  allowedTeams: readonly TypeId<"team">[] | null,
) {
  if (allowedTeams === null) return;
  if (row.messageId) {
    const [msg] = await db
      .select({
        conversationId: conversationMessages.conversationId,
        ticketId: conversationMessages.ticketId,
        sendStatus: conversationMessages.sendStatus,
      })
      .from(conversationMessages)
      .where(eq(conversationMessages.id, row.messageId))
      .limit(1);
    if (!msg || msg.sendStatus !== "sent") {
      throw new HTTPException(404, { message: "File not found" });
    }
    if (msg.conversationId) {
      const [conv] = await db
        .select({ assignedTeamId: conversations.assignedTeamId })
        .from(conversations)
        .where(eq(conversations.id, msg.conversationId))
        .limit(1);
      assertTeamVisible(allowedTeams, conv?.assignedTeamId ?? null, "File");
    } else if (msg.ticketId) {
      const [ticket] = await db
        .select({ assignedTeamId: tickets.assigneeTeamId })
        .from(tickets)
        .where(eq(tickets.id, msg.ticketId))
        .limit(1);
      assertTeamVisible(allowedTeams, ticket?.assignedTeamId ?? null, "File");
    }
    return;
  }
  // Unattached files uploaded by another teammate are not visible to team-scoped collaborators.
  if (!row.postId && !row.commentId && row.uploadedById !== actorPrincipalId) {
    throw new HTTPException(404, { message: "File not found" });
  }
}

const getFile = defineQuillsRoute({
  method: "get",
  path: "/files/{fileId}",
  operationId: "getQuillsFile",
  summary: "Get a file and a short-lived download URL",
  description:
    "Returns the file's details and a signed download URL. Images open inline; other files download as attachments. A teammate without the `update` permission who belongs to support teams sees message files only from conversations and tickets of those teams, and unattached files only when they uploaded them. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  params: fileParams,
  response: file.extend({
    downloadUrl: z.string().openapi({
      description:
        "A signed URL that downloads the file until downloadExpiresAt",
      example:
        "https://storage.example.com/files/invoice-1042.pdf?X-Amz-Expires=900",
    }),
    downloadExpiresAt: responseTimestamp.openapi({
      description: "When downloadUrl stops working",
      example: "2026-11-30T14:20:00.000Z",
    }),
  }),
  responseDescription: "File",
  errors: notFound,
  handler: async ({ db, workspaceId, actor, actions, params }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const [row] = await db
      .select({
        ...fileFields,
        storageKey: files.storageKey,
        messageId: files.messageId,
        postId: files.postId,
        commentId: files.commentId,
        uploadedById: files.uploadedById,
      })
      .from(files)
      .where(live(params.fileId))
      .limit(1);
    if (!row) throw new HTTPException(404, { message: "File not found" });
    await assertFileVisible(db, row, actor.principalId, allowedTeams);
    const {
      storageKey,
      messageId: _m,
      postId: _p,
      commentId: _c,
      uploadedById: _u,
      ...fields
    } = row;
    return {
      ...fields,
      ...(await createDownload({ ...fields, storageKey })),
    };
  },
});

const openFile = defineQuillsRoute({
  method: "post",
  path: "/files/{fileId}/opened",
  operationId: "createQuillsFilesOpened",
  summary: "Count an open of a file",
  description:
    "Adds one to the file's open counter and returns the new count. Not idempotent: each call counts. The same team visibility applies as for GET /files/{fileId}. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  params: fileParams,
  response: z.object({
    openCount: z.number().openapi({
      description: "How many times the file was opened, including this call",
      example: 3,
    }),
  }),
  responseDescription: "Open count",
  errors: notFound,
  event: { none: "A usage counter, not a change to the file" },
  handler: async ({ db, workspaceId, actor, actions, params }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    if (allowedTeams !== null) {
      const [meta] = await db
        .select({
          messageId: files.messageId,
          postId: files.postId,
          commentId: files.commentId,
          uploadedById: files.uploadedById,
        })
        .from(files)
        .where(live(params.fileId))
        .limit(1);
      if (!meta) throw new HTTPException(404, { message: "File not found" });
      await assertFileVisible(db, meta, actor.principalId, allowedTeams);
    }
    const [row] = await db
      .update(files)
      .set({ openCount: sql`${files.openCount} + 1` })
      .where(live(params.fileId))
      .returning({ openCount: files.openCount });
    if (!row) throw new HTTPException(404, { message: "File not found" });
    return row;
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...createFile)
  .openapi(...getFile)
  .openapi(...openFile);
