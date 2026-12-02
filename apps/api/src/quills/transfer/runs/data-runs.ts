import { desc, eq } from "drizzle-orm";
import {
  apiRouter,
  nullableResponseTimestamp,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../../openapi";
import { exportRuns } from "../../../database/quills/schema/export-runs";
import { importRuns } from "../../../database/quills/schema/import-runs";
import { defineQuillsRoute } from "../../framework/define-route";

// Run history for Settings > Imports & exports. An export holds rows that its initiator can read, so
// export runs are visible only to the teammate who started them. Import runs are workspace history.

const rowsOf = (kind: string) =>
  `Rows in the ${kind} file. Present only for a ${kind} export.`;
export const exportRunItem = z.object({
  id: z.string().openapi({
    description: "The export run ID.",
    example: "export_run_01m8rxfrbhfzr9r837k90wcggm",
  }),
  status: z.enum(exportRuns.status.enumValues).openapi({
    description:
      "`pending`: queued. `running`: the file is being written. `completed`: the file is ready to download until `expiresAt`. `failed`: the export stopped; `error` says why.",
    example: "completed",
  }),
  fileName: z.string().openapi({
    description:
      "The CSV file name: the export kind, the workspace slug and the UTC date the run started.",
    example: "posts-acme-2026-11-30.csv",
  }),
  sizeBytes: z.number().nullable().openapi({
    description: "The file size in bytes. Null until the file is written.",
    example: 48213,
  }),
  /** Rows in the file, by export kind. */
  entityCounts: z
    .object({
      posts: z
        .number()
        .optional()
        .openapi({
          description: rowsOf("posts"),
          example: 120,
        }),
      users: z
        .number()
        .optional()
        .openapi({
          description: rowsOf("users"),
          example: 340,
        }),
      companies: z
        .number()
        .optional()
        .openapi({
          description: rowsOf("companies"),
          example: 25,
        }),
      conversations: z
        .number()
        .optional()
        .openapi({
          description: rowsOf("conversations"),
          example: 980,
        }),
    })
    .nullable()
    .openapi({
      description:
        "Rows in the file, keyed by export kind. Null until the file is written.",
    }),
  error: z.string().nullable().openapi({
    description: "Why the export failed. Null unless `status` is `failed`.",
    example: "The export stopped before it finished",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the run was requested.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  finishedAt: nullableResponseTimestamp.openapi({
    description:
      "When the run completed or failed. Null while it is pending or running.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  expiresAt: nullableResponseTimestamp.openapi({
    description:
      "When the file stops being downloadable and is removed: 7 days after a completed run finished. Null for a run that has not completed.",
    example: "2026-12-07T14:05:00.000Z",
  }),
});
export const exportRunFields = {
  id: exportRuns.id,
  status: exportRuns.status,
  fileName: exportRuns.fileName,
  sizeBytes: exportRuns.sizeBytes,
  entityCounts: exportRuns.entityCounts,
  error: exportRuns.error,
  createdAt: exportRuns.createdAt,
  finishedAt: exportRuns.finishedAt,
  expiresAt: exportRuns.expiresAt,
};

export const importRunItem = z.object({
  id: z.string().openapi({
    description: "The import run ID.",
    example: "import_run_01m8rxfrbhfzr9r83a29m5ke14",
  }),
  source: z.enum(importRuns.source.enumValues).openapi({
    description:
      "Where the data came from. Runs started with `createQuillsImport` are `csv`; `uservoice`, `canny` and `api` appear on imported history.",
    example: "csv",
  }),
  fileName: z.string().openapi({
    description: "The name of the imported file.",
    example: "feedback-export.csv",
  }),
  status: z.enum(importRuns.status.enumValues).openapi({
    description:
      "`pending`: queued. `running`: the job is checking and importing rows. `completed`: every valid row was imported. `failed`: nothing was imported; `errorReport` says why. `dry_run` appears only on imported history.",
    example: "completed",
  }),
  totals: z
    .object({
      rows: z.number().openapi({
        description: "Data rows in the file.",
        example: 250,
      }),
      created: z.number().openapi({
        description: "Posts created.",
        example: 240,
      }),
      updated: z.number().openapi({
        description:
          "Existing posts updated. CSV imports never update posts, so this is 0.",
        example: 0,
      }),
      skipped: z.number().openapi({
        description:
          "Rows skipped because an earlier import already created a post with their `source_id`.",
        example: 10,
      }),
      errors: z.number().openapi({
        description:
          "Invalid rows. Any error fails the run and imports nothing.",
        example: 0,
      }),
    })
    .nullable()
    .openapi({
      description: "Row counts. Null until the job has checked the file.",
    }),
  errorReport: z
    .array(
      z.object({
        row: z.number().openapi({
          description:
            "The data row number, starting at 1 for the first row after the header. 0: the error is about the whole file or the target board.",
          example: 12,
        }),
        message: z.string().openapi({
          description: "What is wrong with the row.",
          example: "Unknown status: someday",
        }),
        field: z.string().optional().openapi({
          description:
            "The column or field at fault, when the error names one.",
          example: "status",
        }),
      }),
    )
    .nullable()
    .openapi({
      description:
        "The first 100 row errors. Null when there are none or the job has not checked the file yet.",
    }),
  createdAt: responseTimestamp.openapi({
    description: "When the run was requested.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  finishedAt: nullableResponseTimestamp.openapi({
    description:
      "When the run completed or failed. Null while it is pending or running.",
    example: "2026-11-30T14:05:00.000Z",
  }),
});
export const importRunFields = {
  id: importRuns.id,
  source: importRuns.source,
  fileName: importRuns.fileName,
  status: importRuns.status,
  totals: importRuns.totals,
  errorReport: importRuns.errorReport,
  createdAt: importRuns.createdAt,
  finishedAt: importRuns.finishedAt,
};

const page = z.object({
  limit: pagingNumber(1, 50, 20).openapi({
    description: "The maximum number of runs to return. Default 20.",
    example: 20,
  }),
});

const listExportRuns = defineQuillsRoute({
  method: "get",
  path: "/transfer/export-runs",
  operationId: "listQuillsExportRuns",
  summary: "List the caller's export runs, newest first",
  description:
    "Lists the export runs that the caller started, newest first, up to `limit`. Other teammates' runs are left out: an export holds the rows that its initiator can read. Not paginated. Requires the `manage_settings` permission.",
  action: "manage_settings",
  query: page,
  response: z.object({
    items: z
      .array(exportRunItem)
      .openapi({ description: "The caller's export runs, newest first." }),
  }),
  responseDescription: "Export runs",
  handler: async ({ db, actor, query }) => ({
    items: await db
      .select(exportRunFields)
      .from(exportRuns)
      .where(eq(exportRuns.initiatedByPrincipalId, actor.principalId))
      .orderBy(desc(exportRuns.createdAt), desc(exportRuns.id))
      .limit(query.limit),
  }),
});

const listImportRuns = defineQuillsRoute({
  method: "get",
  path: "/transfer/import-runs",
  operationId: "listQuillsImportRuns",
  summary: "List the workspace's import runs, newest first",
  description:
    "Lists every import run of the workspace, whoever started it, newest first, up to `limit`. Not paginated. Requires the `manage_settings` permission.",
  action: "manage_settings",
  query: page,
  response: z.object({
    items: z
      .array(importRunItem)
      .openapi({ description: "The import runs, newest first." }),
  }),
  responseDescription: "Import runs",
  handler: async ({ db, query }) => ({
    items: await db
      .select(importRunFields)
      .from(importRuns)
      .orderBy(desc(importRuns.createdAt), desc(importRuns.id))
      .limit(query.limit),
  }),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listExportRuns)
  .openapi(...listImportRuns);
