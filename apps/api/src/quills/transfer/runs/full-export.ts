import { sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../../openapi";
import { settings } from "../../../database/quills/schema/auth";
import {
  exportRuns,
  exportSchedules,
} from "../../../database/quills/schema/export-runs";
import { defineQuillsRoute } from "../../framework/define-route";
import { isWorkspaceQuillsStorageKey, readObject } from "../../framework/files";
import {
  sealCredentials,
  validateWebhookUrl,
} from "../../framework/integration-config";
import { loadCanonicalWorkspaceMembers } from "../../framework/platform-reads";
import {
  exportWorkspaceZipBundle,
  importWorkspaceZipBundle,
  mapFullImportError,
} from "../zip-bundle";
import {
  CADENCES,
  fullExportBody,
  fullExportResponse,
  scheduleViewSchema,
  setScheduleBody,
} from "./full-export-schema";

function computeNextRunAt(
  cadence: (typeof CADENCES)[number],
  from = new Date(),
) {
  const days = cadence === "daily" ? 1 : cadence === "weekly" ? 7 : 30;
  return new Date(from.getTime() + days * 86_400_000);
}

const MAX_ATTACHMENT_EXPORT_BYTES = 10 * 1024 * 1024;

const fullExportZip = defineQuillsRoute({
  method: "post",
  path: "/transfer/full-export",
  operationId: "exportQuillsWorkspaceZip",
  summary:
    "Export the full workspace as a portable .zip archive (NDJSON + Markdown KB + manifest)",
  description:
    "Builds a standard PKZIP archive containing manifest.json, data/<table>.ndjson for every portable table (redacting secrets and omitting scheduled backup credentials), articles/<slug>.md for live KB articles, and bounded attachment bytes from storage when available, returning it inline as base64. Requires an interactive session (API keys are refused) plus the `manage_settings` and `view_revenue` permissions.",
  action: "manage_settings",
  alsoRequires: ["view_revenue"],
  sessionOnly: true,
  body: fullExportBody,
  response: fullExportResponse,
  responseDescription: "Portable workspace .zip archive and manifest",
  event: (_input, result) => ({
    type: "export.finished",
    entityType: "export_run",
    entityId: result.runId,
    payload: { format: "zip", sizeBytes: String(result.sizeBytes) },
  }),
  handler: async ({ db, actor, body }) => {
    const [workspace] = await db
      .select({ slug: settings.slug })
      .from(settings)
      .limit(1);
    const slug = workspace?.slug ?? actor.workspaceId;
    const sinceDate = body.since ? new Date(body.since) : null;
    let bundle: Awaited<ReturnType<typeof exportWorkspaceZipBundle>>;
    let totalAttachmentBytes = 0;
    const MAX_TOTAL_ATTACHMENT_BYTES = 25 * 1024 * 1024;
    try {
      bundle = await exportWorkspaceZipBundle(db, actor.workspaceId, {
        since: sinceDate,
        readFileBytes: async (storageKey) => {
          if (!isWorkspaceQuillsStorageKey(storageKey, actor.workspaceId)) {
            return null;
          }
          if (totalAttachmentBytes >= MAX_TOTAL_ATTACHMENT_BYTES) return null;
          try {
            const bytes = await readObject(
              storageKey,
              Math.min(
                MAX_ATTACHMENT_EXPORT_BYTES,
                MAX_TOTAL_ATTACHMENT_BYTES - totalAttachmentBytes,
              ),
            );
            if (bytes) totalAttachmentBytes += bytes.byteLength;
            return bytes;
          } catch {
            return null;
          }
        },
      });
    } catch (err) {
      if (err instanceof Error && /exceeds/i.test(err.message)) {
        throw new HTTPException(413, { message: err.message });
      }
      throw err;
    }
    const { zip, manifest } = bundle;
    const fileName = `workspace-export-${slug}-${new Date().toISOString().slice(0, 10)}.zip`;
    const now = new Date();
    const [run] = await db
      .insert(exportRuns)
      .values({
        status: "completed",
        format: "zip",
        since: sinceDate,
        fileName,
        sizeBytes: zip.byteLength,
        fileCount: manifest.fileCount + manifest.markdownArticleCount,
        entityCounts: manifest.tableCounts,
        manifestJson: manifest as unknown as Record<string, unknown>,
        initiatedByPrincipalId: actor.principalId,
        finishedAt: now,
      })
      .returning({ id: exportRuns.id });

    return {
      runId: run!.id,
      fileName,
      sizeBytes: zip.byteLength,
      manifest: {
        format: manifest.format,
        version: manifest.version,
        exportedAt: manifest.exportedAt,
        since: manifest.since,
        tables: Object.entries(manifest.tableCounts).map(([table, count]) => ({
          table,
          count,
        })),
        markdownArticleCount: manifest.markdownArticleCount,
        fileCount: manifest.fileCount,
      },
      zipBase64: zip.toString("base64"),
    };
  },
});

const getSchedule = defineQuillsRoute({
  method: "get",
  path: "/transfer/export-schedule",
  operationId: "getQuillsExportSchedule",
  summary: "Get the workspace's scheduled S3/R2 backup configuration",
  description:
    "Returns the saved backup schedule without its credentials, or null when none is saved. The schedule is stored, but no job runs scheduled backups yet. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    schedule: scheduleViewSchema.nullable().openapi({
      description: "The backup schedule. Null when none is saved.",
    }),
  }),
  responseDescription: "Current backup schedule or null",
  handler: async ({ db }) => {
    const [row] = await db.select().from(exportSchedules).limit(1);
    if (!row) return { schedule: null };
    return {
      schedule: {
        id: row.id,
        enabled: row.enabled,
        cadence: row.cadence,
        destinationEndpoint: row.destinationEndpoint,
        bucket: row.bucket,
        prefix: row.prefix,
        region: row.region,
        hasCredentials: row.sealedCredentials.length > 0,
        lastRunAt: row.lastRunAt,
        nextRunAt: row.nextRunAt,
        lastStatus: row.lastStatus,
        lastError: row.lastError,
        updatedAt: row.updatedAt,
      },
    };
  },
});

const setSchedule = defineQuillsRoute({
  method: "put",
  path: "/transfer/export-schedule",
  operationId: "setQuillsExportSchedule",
  summary: "Configure scheduled S3/R2 workspace exports",
  description:
    "Creates or replaces the workspace's backup schedule. Validates the S3/R2 destination URL against HTTPS and SSRF rules (blocks loopback/private/metadata IPs) and encrypts credentials via NOTIFICATION_SECRET_ENCRYPTION_KEY. Credentials are never returned. The schedule is stored, but no job runs scheduled backups yet. Records an `export_schedule.updated` event. Requires an interactive session (API keys are refused) and the `manage_settings` permission.",
  action: "manage_settings",
  sessionOnly: true,
  body: setScheduleBody,
  response: z.object({
    schedule: scheduleViewSchema.openapi({
      description: "The saved schedule.",
    }),
  }),
  responseDescription: "Saved backup schedule (without plaintext credentials)",
  errors: {
    400: "The destination endpoint is not a valid https:// URL, carries credentials, a query or a fragment, or resolves to a disallowed address",
    409: "The server has no NOTIFICATION_SECRET_ENCRYPTION_KEY set, so it cannot store the credentials",
  },
  event: (_input, result) => ({
    type: "export_schedule.updated",
    entityType: "export_schedule",
    entityId: result.schedule.id,
    payload: {
      cadence: result.schedule.cadence,
      enabled: String(result.schedule.enabled),
    },
  }),
  handler: async ({ db, body }) => {
    await assertCleanExportEndpoint(body.destinationEndpoint);
    const sealed = sealCredentials({
      accessKeyId: body.accessKey,
      secretAccessKey: body.secretAccessKey,
    });
    const now = new Date();
    const nextRunAt = body.enabled ? computeNextRunAt(body.cadence, now) : null;
    const payload = {
      enabled: body.enabled,
      cadence: body.cadence,
      destinationEndpoint: body.destinationEndpoint,
      bucket: body.bucket,
      prefix: body.prefix,
      region: body.region,
      sealedCredentials: sealed,
      nextRunAt,
      updatedAt: now,
    };
    const [saved] = await db
      .insert(exportSchedules)
      .values(payload)
      .onConflictDoUpdate({
        target: exportSchedules.workspaceId,
        set: payload,
      })
      .returning();
    return { schedule: toScheduleView(saved!) };
  },
});

async function assertCleanExportEndpoint(endpoint: string) {
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new HTTPException(400, { message: "Invalid destination endpoint" });
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    throw new HTTPException(400, {
      message: "Destination endpoint must be a clean https:// URL",
    });
  }
  try {
    await validateWebhookUrl(endpoint);
  } catch {
    throw new HTTPException(400, {
      message: "Destination endpoint is not allowed (SSRF protection)",
    });
  }
}

function toScheduleView(row: typeof exportSchedules.$inferSelect) {
  return {
    id: row.id,
    enabled: row.enabled,
    cadence: row.cadence,
    destinationEndpoint: row.destinationEndpoint,
    bucket: row.bucket,
    prefix: row.prefix,
    region: row.region,
    hasCredentials: true,
    lastRunAt: row.lastRunAt,
    nextRunAt: row.nextRunAt,
    lastStatus: row.lastStatus,
    lastError: row.lastError,
    updatedAt: row.updatedAt,
  };
}

const deleteSchedule = defineQuillsRoute({
  method: "delete",
  path: "/transfer/export-schedule",
  operationId: "deleteQuillsExportSchedule",
  summary: "Delete the workspace's scheduled S3/R2 export configuration",
  description:
    "Removes the backup schedule and its stored credentials. Deleting when none is saved succeeds with `deleted: false`. Records an `export_schedule.deleted` event when a schedule was removed. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    deleted: z.boolean().openapi({
      description:
        "True when a schedule was removed; false when none was saved.",
      example: true,
    }),
  }),
  responseDescription: "Whether a schedule was removed",
  event: (_input, result) =>
    result.deleted && {
      type: "export_schedule.deleted",
      entityType: "export_schedule",
      entityId: "default",
    },
  handler: async ({ db }) => {
    const removed = await db
      .delete(exportSchedules)
      .returning({ id: exportSchedules.id });
    return { deleted: removed.length > 0 };
  },
});

const fullImportZip = defineQuillsRoute({
  method: "post",
  path: "/transfer/full-import",
  operationId: "importQuillsWorkspaceZip",
  summary: "Restore a portable workspace .zip archive into this workspace",
  description:
    "Validates and restores a portable workspace .zip archive generated by `exportQuillsWorkspaceZip` into an empty workspace, supporting `dryRun` preview (rolled back via savepoint). Requires an interactive session plus `manage_settings` and `view_revenue`.",
  action: "manage_settings",
  alsoRequires: ["view_revenue"],
  sessionOnly: true,
  body: z.object({
    zipBase64: z.string().min(4).max(32_000_000).openapi({
      description: "Base64-encoded PKZIP workspace archive.",
    }),
    dryRun: z.boolean().optional().openapi({
      description:
        "When true, validates and plans the import inside a rolled-back savepoint without committing rows.",
      example: false,
    }),
  }),
  response: z.object({
    dryRun: z.boolean(),
    restoredFileCount: z.number().int(),
    tablesImported: z.number().int(),
  }),
  responseDescription: "Summary of the restored workspace archive",
  errors: {
    400: "Archive is malformed, invalid, or references disallowed storage keys",
    409: "Target workspace is not empty",
  },
  event: {
    none: "importWorkspaceArchive records workspace.imported inside the transaction with the restored actor",
  },
  handler: async ({ db, actor, body }) => {
    const [ws] = await db
      .select({ name: settings.name, slug: settings.slug })
      .from(settings)
      .limit(1);
    const members = await loadCanonicalWorkspaceMembers(
      actor.workspaceId,
      actor.userId,
    );
    const zipBytes = Buffer.from(body.zipBase64, "base64");
    const dryRun = Boolean(body.dryRun);
    await db.execute(sql`SAVEPOINT quills_zip_import`);
    try {
      const outcome = await importWorkspaceZipBundle(db, actor, zipBytes, {
        workspaceId: actor.workspaceId,
        members,
        workspace: {
          name: ws?.name ?? "Workspace",
          slug: ws?.slug ?? actor.workspaceId,
        },
        dryRun,
      });
      if (dryRun) {
        await db.execute(sql`ROLLBACK TO SAVEPOINT quills_zip_import`);
      }
      await db.execute(sql`RELEASE SAVEPOINT quills_zip_import`);
      return {
        dryRun,
        restoredFileCount: outcome.restoredFileCount,
        tablesImported: Object.keys(outcome.manifest.tableCounts ?? {}).length,
      };
    } catch (err) {
      try {
        await db.execute(sql`ROLLBACK TO SAVEPOINT quills_zip_import`);
        await db.execute(sql`RELEASE SAVEPOINT quills_zip_import`);
      } catch {
        // Outer transaction already aborted; rethrow original error.
        throw err;
      }
      mapFullImportError(err);
    }
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...fullExportZip)
  .openapi(...fullImportZip)
  .openapi(...getSchedule)
  .openapi(...setSchedule)
  .openapi(...deleteSchedule);
