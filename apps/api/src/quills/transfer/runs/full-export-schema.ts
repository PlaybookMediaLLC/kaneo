// Request and response schemas of the full workspace export and scheduled backup routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import {
  nullableResponseTimestamp,
  responseTimestamp,
  z,
} from "../../../openapi";
import { credentialText } from "../../framework/integration-config";

export const CADENCES = ["daily", "weekly", "monthly"] as const;

const enabledDescription = "Whether scheduled backups are on.";
const cadenceDescription =
  "How often a backup is due: `daily` (every day), `weekly` (every 7 days) or `monthly` (every 30 days).";
const endpointDescription =
  "The S3-compatible endpoint URL of the destination, such as an R2 account endpoint. HTTPS only, with no credentials, query or fragment, and not a loopback, private or cloud metadata address.";
const bucketDescription = "The destination bucket name.";
const prefixDescription =
  "The key prefix that backup objects are written under.";
const regionDescription = "The bucket's region. `auto` suits Cloudflare R2.";
export const scheduleViewSchema = z.object({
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

export const fullExportBody = z.object({
  format: z.literal("zip").openapi({
    description: "The archive format. Only `zip` is supported.",
    example: "zip",
  }),
  since: z.iso.datetime({ offset: true }).max(64).optional().openapi({
    description:
      "An ISO 8601 date-time with an offset. Only rows created or updated at or after it are exported; rows without a timestamp are always included. Leave it out for a full export.",
    example: "2026-11-01T00:00:00Z",
  }),
});

export const fullExportResponse = z.object({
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
});

export const setScheduleBody = z.object({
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
});
