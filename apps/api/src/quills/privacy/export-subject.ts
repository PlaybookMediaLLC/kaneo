import { and, desc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal, settings, user } from "../../database/quills/schema/auth";
import { privacyRequests } from "../../database/quills/schema/privacy";
import { defineQuillsRoute } from "../framework/define-route";
import { createDownload, isQuillsStorageConfigured } from "../framework/files";
import { privacyRequestItemSchema } from "./erase-customer";
import { hashSubjectEmail } from "./tombstone";

const requestParams = z.object({
  requestId: flexibleToTypeIdSchema("privacy_request").openapi({
    description: "The privacy request ID.",
    example: "privacy_request_01m8rxfrbhfzr9r837k90wcggm",
  }),
});

function toRequestItem(row: typeof privacyRequests.$inferSelect) {
  const { exportS3Key: _, subjectEmailHash, ...rest } = row;
  return { ...rest, subjectDigest: subjectEmailHash };
}

const requestAccess = defineQuillsRoute({
  method: "post",
  path: "/privacy/access-requests",
  operationId: "createQuillsPrivacyAccessRequest",
  summary: "Start a single-customer data access/portability export",
  description:
    "Queues a background ZIP export containing the customer's profile, posts, comments, votes, conversations, non-internal messages, attachments, tickets, survey responses, and subscriptions. The archive holds data.json and the attachment files: files over 10 MB, and files past a 25 MB total, are left out. Records a `privacy.access_requested` event; a background job builds the archive after commit. Poll `getQuillsPrivacyRequest`, then get a URL from `downloadQuillsPrivacyAccessRequest`; the archive stays available for 7 days. Each call queues a new export. Requires the `manage_settings` permission and configured file storage.",
  action: "manage_settings",
  body: z.object({
    principalId: flexibleToTypeIdSchema("principal").openapi({
      description: "The customer principal whose data to export.",
      example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
    }),
  }),
  response: z.object({
    request: privacyRequestItemSchema.openapi({
      description: "The new access request, in `pending` status.",
    }),
  }),
  responseDescription: "The queued access request",
  errors: {
    404: "No principal with this ID exists in the workspace",
  },
  event: (_input, result) => ({
    type: "privacy.access_requested",
    entityType: "privacy_request",
    entityId: result.request.id,
    payload: { kind: "subject_access" },
  }),
  handler: async ({ db, actor, body }) => {
    if (!isQuillsStorageConfigured()) {
      throw new HTTPException(503, {
        message: "File storage is not configured",
      });
    }
    const [subject] = await db
      .select({
        id: principal.id,
        contactEmail: principal.contactEmail,
        email: user.email,
      })
      .from(principal)
      .leftJoin(user, eq(user.id, principal.userId))
      .where(eq(principal.id, body.principalId))
      .limit(1);
    if (!subject) {
      throw new HTTPException(404, { message: "Customer not found" });
    }
    const [ws] = await db.select({ slug: settings.slug }).from(settings);
    const fileName = `privacy-export-${ws?.slug ?? "workspace"}-${new Date().toISOString().slice(0, 10)}.zip`;
    const [row] = await db
      .insert(privacyRequests)
      .values({
        type: "access",
        subjectPrincipalId: subject.id,
        subjectEmailHash: hashSubjectEmail(
          subject.email ?? subject.contactEmail,
        ),
        status: "pending",
        requestedByPrincipalId: actor.principalId,
        exportFileName: fileName,
      })
      .returning();
    if (!row) throw new Error("Failed to create privacy access request");
    return { request: toRequestItem(row) };
  },
});

const listRequests = defineQuillsRoute({
  method: "get",
  path: "/privacy/requests",
  operationId: "listQuillsPrivacyRequests",
  summary: "List privacy erasure and access requests",
  description:
    "Lists the workspace's privacy requests, newest first, up to `limit`, including portal self-exports. Not paginated. Requires the `manage_settings` permission.",
  action: "manage_settings",
  query: z.object({
    type: z.enum(["erasure", "access"]).optional().openapi({
      description:
        "Only requests of this type: `erasure` receipts or `access` exports. Leave it out for both.",
      example: "access",
    }),
    limit: pagingNumber(1, 100, 30).openapi({
      description: "The maximum number of requests to return. Default 30.",
      example: 30,
    }),
  }),
  response: z.object({
    items: z.array(privacyRequestItemSchema).openapi({
      description: "The privacy requests, newest first.",
    }),
  }),
  responseDescription: "Recent privacy requests and compliance receipts",
  handler: async ({ db, query }) => {
    const rows = await db
      .select()
      .from(privacyRequests)
      .where(query.type ? eq(privacyRequests.type, query.type) : undefined)
      .orderBy(desc(privacyRequests.createdAt), desc(privacyRequests.id))
      .limit(query.limit);
    return {
      items: rows.map(toRequestItem),
    };
  },
});

const getRequest = defineQuillsRoute({
  method: "get",
  path: "/privacy/requests/{requestId}",
  operationId: "getQuillsPrivacyRequest",
  summary: "Get one privacy request",
  description:
    "Returns one erasure receipt or access request with its status and counts. Poll it after `createQuillsPrivacyAccessRequest` until `status` is `completed` or `failed`. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: requestParams,
  response: privacyRequestItemSchema,
  responseDescription: "Privacy request details",
  errors: { 404: "No privacy request with this ID exists in this workspace" },
  handler: async ({ db, params }) => {
    const [row] = await db
      .select()
      .from(privacyRequests)
      .where(eq(privacyRequests.id, params.requestId))
      .limit(1);
    if (!row) {
      throw new HTTPException(404, { message: "Privacy request not found" });
    }
    return toRequestItem(row);
  },
});

const downloadRequest = defineQuillsRoute({
  method: "get",
  path: "/privacy/requests/{requestId}/download",
  operationId: "downloadQuillsPrivacyAccessRequest",
  summary:
    "Get a short-lived download URL for a completed subject access export",
  description:
    "Returns a presigned URL for a completed access export's ZIP archive. The URL stops working at `expiresAt`; request a new one after that, until the export itself expires 7 days after it completed. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: requestParams,
  response: z.object({
    url: z.string().openapi({
      description: "The presigned URL that downloads the ZIP archive.",
      example:
        "https://storage.example.com/privacy/export.zip?X-Amz-Signature=abc123",
    }),
    fileName: z.string().openapi({
      description: "The ZIP file name.",
      example: "privacy-export-acme-2026-11-30.zip",
    }),
    expiresAt: responseTimestamp.openapi({
      description: "When `url` stops working.",
      example: "2026-11-30T15:05:00.000Z",
    }),
  }),
  responseDescription: "Presigned ZIP download URL",
  errors: {
    404: "No completed access export with this ID exists, or its archive has expired",
  },
  auditRead: ({ params }) => ({
    type: "privacy.export_downloaded",
    entityType: "privacy_request",
    entityId: params.requestId,
    payload: {},
  }),
  handler: async ({ db, params }) => {
    const [row] = await db
      .select()
      .from(privacyRequests)
      .where(
        and(
          eq(privacyRequests.id, params.requestId),
          eq(privacyRequests.type, "access"),
        ),
      )
      .limit(1);
    if (
      !row ||
      row.status !== "completed" ||
      !row.exportS3Key ||
      (row.exportExpiresAt && row.exportExpiresAt <= new Date())
    ) {
      throw new HTTPException(404, {
        message: "Privacy export is not available or has expired",
      });
    }
    const fileName = row.exportFileName ?? "privacy-export.zip";
    const download = await createDownload({
      storageKey: row.exportS3Key,
      name: fileName,
      contentType: "application/zip",
    });
    return {
      url: download.downloadUrl,
      fileName,
      expiresAt: download.downloadExpiresAt,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...requestAccess)
  .openapi(...listRequests)
  .openapi(...getRequest)
  .openapi(...downloadRequest);
