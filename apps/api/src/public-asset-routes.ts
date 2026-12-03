import type { OpenAPIHono } from "@hono/zod-openapi";
import { eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { ApiEnvironment } from "./api-environment";
import db, { schema } from "./database";
import { createRoute, errorResponse, z } from "./openapi";
import { getPrivateObject } from "./storage/s3";
import getAvatar from "./user/controllers/get-avatar";
import {
  authorizeAssetAccess,
  isPublicAsset,
} from "./utils/authorize-asset-access";

const SAFE_INLINE_ASSET_TYPES = new Set([
  "image/apng",
  "image/avif",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

function buildContentDisposition(filename: string, inline: boolean) {
  const normalized = filename
    .normalize("NFC")
    .replace(/[\r\n"]/g, "")
    .trim();
  const safeFilename = normalized || "file";
  const asciiFallback =
    safeFilename
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[\\/]/g, "-")
      .replace(/[^\x20-\x7E]+/g, "_")
      .replace(/\s+/g, " ")
      .trim() || "file";
  const encodedFilename = encodeURIComponent(safeFilename).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  const disposition = inline ? "inline" : "attachment";
  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encodedFilename}`;
}

export function registerPublicAssetRoutes(
  api: OpenAPIHono<ApiEnvironment>,
  rateLimitResponse: { $ref: string },
) {
  api.openapi(
    createRoute({
      method: "get",
      operationId: "getAsset",
      path: "/asset/{id}",
      tags: ["Assets"],
      summary: "Download asset",
      description:
        "Downloads an uploaded asset. An asset uploaded to a description in a public project can be read without signing in, unless its workspace is archived. Any other asset needs a session cookie, bearer token or API key of a workspace member who can access the asset's project and holds the `task:read` workspace permission. A staged upload, made while a task is being created and not yet attached to it, can only be read by the user who uploaded it, who needs `task:create` instead. PNG, JPEG, GIF, WebP, AVIF, APNG, HEIC and HEIF images are served inline with their type; everything else is served as an `application/octet-stream` attachment. Public assets may be cached for 5 minutes, others privately for 2 minutes.",
      security: [],
      request: {
        params: z.object({
          id: z.string().openapi({
            description: "ID of the asset.",
            example: "yodwh0iimi26g59fib7eqzer",
          }),
        }),
      },
      responses: {
        200: {
          description:
            "The asset's bytes, with `Content-Disposition` carrying its original file name",
          content: { "*/*": { schema: { type: "string", format: "binary" } } },
        },
        304: { description: "Not modified" },
        401: errorResponse(
          "The asset is not public and the request is not signed in",
        ),
        403: errorResponse(
          "Staged upload owned by another user, no access to the asset's project, missing the `task:read` permission (`task:create` for a staged upload), an API key that is not valid for the workspace, or the workspace is archived (code `WORKSPACE_ARCHIVED`)",
        ),
        404: errorResponse(
          "Asset not found, the caller is not a member of its workspace, the public asset's workspace is archived, or the stored file is missing",
        ),
        429: rateLimitResponse,
      },
    }),
    async (c) => {
      const { id } = c.req.param();
      const [asset] = await db
        .select({
          id: schema.assetTable.id,
          objectKey: schema.assetTable.objectKey,
          mimeType: schema.assetTable.mimeType,
          filename: schema.assetTable.filename,
          surface: schema.assetTable.surface,
          createdBy: schema.assetTable.createdBy,
          workspaceId: schema.assetTable.workspaceId,
          projectId: schema.assetTable.projectId,
          taskId: schema.assetTable.taskId,
          isPublic: schema.projectTable.isPublic,
          workspaceArchived: sql<boolean>`${schema.workspaceTable.archivedAt} is not null`,
        })
        .from(schema.assetTable)
        .innerJoin(
          schema.projectTable,
          eq(schema.assetTable.projectId, schema.projectTable.id),
        )
        .innerJoin(
          schema.workspaceTable,
          eq(schema.projectTable.workspaceId, schema.workspaceTable.id),
        )
        .where(eq(schema.assetTable.id, id))
        .limit(1);

      if (!asset) {
        throw new HTTPException(404, { message: "Asset not found" });
      }

      await authorizeAssetAccess(c, asset);

      try {
        const object = await getPrivateObject(asset.objectKey);
        const storedContentType =
          (object.contentType || asset.mimeType)
            .toLowerCase()
            .split(";")[0]
            ?.trim() ?? "";
        const inline = SAFE_INLINE_ASSET_TYPES.has(storedContentType);

        return new Response(object.body as BodyInit, {
          headers: {
            "Cache-Control": isPublicAsset(asset)
              ? "public, max-age=300"
              : "private, max-age=120",
            "Content-Disposition": buildContentDisposition(
              asset.filename,
              inline,
            ),
            "Content-Length": object.contentLength?.toString() || "",
            "Content-Type": inline
              ? storedContentType
              : "application/octet-stream",
            "X-Content-Type-Options": "nosniff",
            ETag: object.etag || "",
            "Last-Modified": object.lastModified?.toUTCString() || "",
          },
        });
      } catch (error) {
        console.error("Failed to stream asset:", error);
        throw new HTTPException(404, { message: "Asset object not found" });
      }
    },
  );

  api.openapi(
    createRoute({
      method: "get",
      operationId: "getUserAvatar",
      path: "/user/avatar/{id}",
      tags: ["User"],
      summary: "Download avatar",
      description:
        "Downloads a user avatar by its avatar ID. Public, immutable, and cache-friendly: the ID changes whenever the avatar is replaced, so responses may be cached for a year. Send the returned `ETag` in `If-None-Match` to get a 304.",
      security: [],
      request: {
        params: z.object({
          id: z.string().openapi({
            description:
              "ID of the avatar, the last part of the URL returned by `uploadUserAvatar`. Not the user ID.",
            example: "yodwh0iimi26g59fib7eqzer",
          }),
        }),
      },
      responses: {
        200: {
          description:
            "The avatar image, as PNG, JPEG or WebP, in the type it was uploaded with",
          content: {
            "image/*": { schema: { type: "string", format: "binary" } },
          },
        },
        304: {
          description:
            "Not modified: `If-None-Match` matches the avatar's ETag",
        },
        404: errorResponse(
          "Avatar not found, for example because it was replaced or removed",
        ),
      },
    }),
    async (c) => {
      const { id } = c.req.valid("param");
      const avatar = await getAvatar(id);

      if (!avatar) {
        throw new HTTPException(404, { message: "Avatar not found" });
      }

      const etag = `"${avatar.id}"`;
      if (c.req.header("If-None-Match") === etag) {
        return new Response(null, { status: 304, headers: { ETag: etag } });
      }

      return new Response(new Uint8Array(avatar.data) as BodyInit, {
        headers: {
          "Cache-Control": "public, max-age=31536000, immutable",
          "Content-Length": avatar.size.toString(),
          "Content-Type": avatar.mimeType,
          "X-Content-Type-Options": "nosniff",
          ETag: etag,
          "Last-Modified": avatar.updatedAt.toUTCString(),
        },
      });
    },
  );
}
