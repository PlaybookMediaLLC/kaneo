import { HTTPException } from "hono/http-exception";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../../openapi";
import { settings } from "../../../database/quills/schema/auth";
import {
  exportRuns,
  exportSchedules,
} from "../../../database/quills/schema/export-runs";
import { defineQuillsRoute } from "../../framework/define-route";
import {
  credentialText,
  sealCredentials,
  validateWebhookUrl,
} from "../../framework/integration-config";
import { exportWorkspaceZipBundle } from "../zip-bundle";

const CADENCES = ["daily", "weekly", "monthly"] as const;

function computeNextRunAt(
  cadence: (typeof CADENCES)[number],
  from = new Date(),
) {
  const days = cadence === "daily" ? 1 : cadence === "weekly" ? 7 : 30;
  return new Date(from.getTime() + days * 86_400_000);
}

const enabledDescription = "Whether scheduled backups are on.";
const cadenceDescription =
  "How often a backup is due: `daily` (every day), `weekly` (every 7 days) or `monthly` (every 30 days).";
const endpointDescription =
  "The S3-compatible endpoint URL of the destination, such as an R2 account endpoint. HTTPS only, with no credentials, query or fragment, and not a loopback, private or cloud metadata address.";
const bucketDescription = "The destination bucket name.";
const prefixDescription =
  "The key prefix that backup objects are written under.";
const regionDescription = "The bucket's region. `auto` suits Cloudflare R2.";
const scheduleViewSchema = z.object({
  id: z.string().openapi({
    description: "The schedule ID, a UUID.",
    example: "4f2c9a7e-1b3d-4e5f-8a6b-2c1d0e9f8a7b",
  }),
  enabled: z
    .boolean()
    .openapi({ description: enabledDescription, example: true }),
  cadence: z
    .enum(CADENCES)
    .openapi({ description: cadenceDescription, example: "weekly" }),
  destinationEndpoint: z.string().openapi({
    description: endpointDescription,
    example: "https://0123456789abcdef.r2.cloudflarestorage.com",
  }),
  bucket: z.string().openapi({
    description: bucketDescription,
    example: "acme-backups",
  }),
  prefix: z.string().openapi({
    description: prefixDescription,
    example: "acme-backups/",
  }),
  region: z
    .string()
    .openapi({ description: regionDescription, example: "auto" }),
  hasCredentials: z.boolean().openapi({
    description:
      "Whether access credentials are stored. The credentials themselves are never returned.",
    example: true,
  }),
  lastRunAt: nullableResponseTimestamp.openapi({
    description: "When a scheduled backup last ran. Null when none has run.",
    example: null,
  }),
  nextRunAt: nullableResponseTimestamp.openapi({
    description:
      "When the next backup is due: one cadence after the schedule was last saved. Null when the schedule is disabled.",
    example: "2026-12-07T14:05:00.000Z",
  }),
  lastStatus: z.string().nullable().openapi({
    description:
      "The outcome of the last scheduled backup. Null when none has run.",
    example: null,
  }),
  lastError: z.string().nullable().openapi({
    description:
      "The error of the last scheduled backup. Null when none is recorded.",
    example: null,
  }),
  updatedAt: responseTimestamp.openapi({
    description: "When the schedule was last saved.",
    example: "2026-11-30T14:05:00.000Z",
  }),
});

const fullExportZip = defineQuillsRoute({
  method: "post",
  path: "/transfer/full-export",
  operationId: "exportQuillsWorkspaceZip",
  summary:
    "Export the full workspace as a portable .zip archive (NDJSON + Markdown KB + manifest)",
  description:
    "Builds a standard PKZIP archive containing manifest.json, data/<table>.ndjson for every portable table (redacting secrets and omitting scheduled backup credentials), and articles/<slug>.md for live KB articles, and returns it inline as base64. Operational tables such as events, jobs and rate limits are left out, and attachment bytes are not included. The request builds the whole archive before it answers. Records a completed export run, which appears in `listQuillsExportRuns` but has no downloadable file, and an `export.finished` event. Requires an interactive session (API keys are refused) plus the `manage_settings` and `view_revenue` permissions.",
  action: "manage_settings",
  alsoRequires: ["view_revenue"],
  sessionOnly: true,
  body: z.object({
    format: z.literal("zip").openapi({
      description: "The archive format. Only `zip` is supported.",
      example: "zip",
    }),
    since: z.iso.datetime({ offset: true }).max(64).optional().openapi({
      description:
        "An ISO 8601 date-time with an offset. Only rows created or updated at or after it are exported; rows without a timestamp are always included. Leave it out for a full export.",
      example: "2026-11-01T00:00:00Z",
    }),
  }),
  response: z.object({
    runId: z.string().openapi({
      description: "The ID of the export run that records this export.",
      example: "export_run_01m8rxfrbhfzr9r837k90wcggm",
    }),
    fileName: z.string().openapi({
      description:
        "A suggested file name: the workspace slug and the UTC export date.",
      example: "workspace-export-acme-2026-11-30.zip",
    }),
    sizeBytes: z.number().openapi({
      description: "The archive size in bytes, before base64 encoding.",
      example: 1048576,
    }),
    manifest: z
      .object({
        format: z.literal("kaneo-workspace-zip").openapi({
          description: "The archive format identifier.",
          example: "kaneo-workspace-zip",
        }),
        version: z.literal(1).openapi({
          description: "The archive format version.",
          example: 1,
        }),
        exportedAt: z.string().openapi({
          description:
            "When the archive was built, as an ISO 8601 UTC date-time.",
          example: "2026-11-30T14:05:00.000Z",
        }),
        since: z.string().nullable().openapi({
          description:
            "The `since` cutoff as an ISO 8601 UTC date-time. Null for a full export.",
          example: null,
        }),
        tables: z
          .array(
            z.object({
              table: z.string().openapi({
                description: "The database table name.",
                example: "posts",
              }),
              count: z.number().openapi({
                description:
                  "Rows exported from the table. A table with 0 rows has no NDJSON file.",
                example: 120,
              }),
            }),
          )
          .openapi({ description: "Exported row counts per portable table." }),
        markdownArticleCount: z.number().openapi({
          description:
            "Knowledge base articles written as Markdown files under articles/.",
          example: 18,
        }),
        fileCount: z.number().openapi({
          description:
            "Attachment files included under files/. This route includes none, so it is 0.",
          example: 0,
        }),
      })
      .openapi({ description: "A summary of the archive's manifest.json." }),
    zipBase64: z.string().openapi({
      description: "The whole .zip archive, base64-encoded.",
      example: "UEsDBBQAAAAIAA==",
    }),
  }),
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
    try {
      bundle = await exportWorkspaceZipBundle(db, actor.workspaceId, {
        since: sinceDate,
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
  body: z.object({
    enabled: z
      .boolean()
      .default(true)
      .openapi({
        description: `${enabledDescription} Default true.`,
        example: true,
      }),
    cadence: z
      .enum(CADENCES)
      .default("weekly")
      .openapi({
        description: `${cadenceDescription} Default \`weekly\`.`,
        example: "weekly",
      }),
    destinationEndpoint: z.url().max(300).openapi({
      description: endpointDescription,
      example: "https://0123456789abcdef.r2.cloudflarestorage.com",
    }),
    bucket: z.string().trim().min(1).max(120).openapi({
      description: bucketDescription,
      example: "acme-backups",
    }),
    prefix: z.string().trim().max(200).default("kaneo-backups/").openapi({
      description: prefixDescription,
      example: "acme-backups/",
    }),
    region: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .default("auto")
      .openapi({
        description: `${regionDescription} Default \`auto\`.`,
        example: "auto",
      }),
    accessKey: z.string().min(4).max(200).regex(credentialText).openapi({
      description:
        "The access key ID for the bucket, in printable ASCII without spaces. Stored encrypted and never returned.",
      example: "AKIAEXAMPLEKEY",
    }),
    secretAccessKey: z.string().min(8).max(400).regex(credentialText).openapi({
      description:
        "The secret access key for the bucket, in printable ASCII without spaces. Stored encrypted and never returned.",
      example: "exampleSecretAccessKey123",
    }),
  }),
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
    let parsedEndpoint: URL;
    try {
      parsedEndpoint = new URL(body.destinationEndpoint);
    } catch {
      throw new HTTPException(400, { message: "Invalid destination endpoint" });
    }
    if (
      parsedEndpoint.protocol !== "https:" ||
      parsedEndpoint.username ||
      parsedEndpoint.password ||
      parsedEndpoint.search ||
      parsedEndpoint.hash
    ) {
      throw new HTTPException(400, {
        message: "Destination endpoint must be a clean https:// URL",
      });
    }
    try {
      await validateWebhookUrl(body.destinationEndpoint);
    } catch {
      throw new HTTPException(400, {
        message: "Destination endpoint is not allowed (SSRF protection)",
      });
    }
    const sealed = sealCredentials({
      accessKeyId: body.accessKey,
      secretAccessKey: body.secretAccessKey,
    });
    const now = new Date();
    const nextRunAt = body.enabled ? computeNextRunAt(body.cadence, now) : null;
    const [saved] = await db
      .insert(exportSchedules)
      .values({
        enabled: body.enabled,
        cadence: body.cadence,
        destinationEndpoint: body.destinationEndpoint,
        bucket: body.bucket,
        prefix: body.prefix,
        region: body.region,
        sealedCredentials: sealed,
        nextRunAt,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: exportSchedules.workspaceId,
        set: {
          enabled: body.enabled,
          cadence: body.cadence,
          destinationEndpoint: body.destinationEndpoint,
          bucket: body.bucket,
          prefix: body.prefix,
          region: body.region,
          sealedCredentials: sealed,
          nextRunAt,
          updatedAt: now,
        },
      })
      .returning();

    return {
      schedule: {
        id: saved!.id,
        enabled: saved!.enabled,
        cadence: saved!.cadence,
        destinationEndpoint: saved!.destinationEndpoint,
        bucket: saved!.bucket,
        prefix: saved!.prefix,
        region: saved!.region,
        hasCredentials: true,
        lastRunAt: saved!.lastRunAt,
        nextRunAt: saved!.nextRunAt,
        lastStatus: saved!.lastStatus,
        lastError: saved!.lastError,
        updatedAt: saved!.updatedAt,
      },
    };
  },
});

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

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...fullExportZip)
  .openapi(...getSchedule)
  .openapi(...setSchedule)
  .openapi(...deleteSchedule);
