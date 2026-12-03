import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../../openapi";
import { files } from "../../../database/quills/schema/files";
import { importRuns } from "../../../database/quills/schema/import-runs";
import { defineQuillsRoute } from "../../framework/define-route";
import {
  holdVerifiedUpload,
  uploadedObject,
  verifyUpload,
} from "../../framework/files";
import { findBoard, loadProjects } from "../../feedback/visibility";
import { importRunFields, importRunItem } from "./data-runs";

// Post CSV import runs. The request verifies the upload, keeps the object referenced and records
// the run; the quills.transfer job validates every row and imports all of them or none.

/** The largest CSV file an import reads. */
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const csvTypes = new Set([
  "text/csv",
  "text/plain",
  "application/csv",
  "application/vnd.ms-excel",
]);
const runParams = z.object({
  runId: flexibleToTypeIdSchema("import_run").openapi({
    description: "The import run ID.",
    example: "import_run_01m8rxfrbhfzr9r83a29m5ke14",
  }),
});

const createRun = defineQuillsRoute({
  method: "post",
  path: "/transfer/import-runs",
  operationId: "createQuillsImport",
  summary: "Start a post CSV import run",
  description:
    "Upload the CSV with a URL from POST /files/uploads (purpose `file`), then start the run. Columns: `title` (required), and `content`, `status`, `tags`, `board`, `author_email`, `author_name`, `created_at` and `source_id`. Headers match case and spacing aside, and the common names of other feedback tools' exports also match (for example `Post Title`, `Details`, `Description`, `Post Status`, `Email`, `Created`, `URL`), so such an export imports as it is. Their status words (for example `shipped`, `declined`, `in development`) map to the default status of the same meaning, and a date and time without a zone is read as UTC. Vote counts are not imported. Rows without `board` go to `boardId`. The job checks every row first: one invalid row fails the run with an error report and imports nothing. A row whose `source_id` an earlier import created is skipped. Records an `import.requested` event; a background job imports the file after commit. Poll `getQuillsImportRuns` for the outcome. The file must be a CSV of at most 10 MB. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: uploadedObject.extend({
    name: z
      .string()
      .trim()
      .min(1)
      .max(255)
      .regex(/^[^\\/\p{Cc}]+$/u, "Invalid file name")
      .openapi({
        description:
          "The file name to show in the run history. It must not contain slashes or control characters.",
        example: "feedback-export.csv",
      }),
    boardId: flexibleToTypeIdSchema("board").openapi({
      description:
        "The board that receives rows without a `board` column value. The caller must be able to see it.",
      example: "board_01m8rxfrbhfzr9r83a29m5ke14",
    }),
  }),
  response: z.object({
    runId: z.string().openapi({
      description: "The new import run's ID.",
      example: "import_run_01m8rxfrbhfzr9r83a29m5ke14",
    }),
    status: z.enum(importRuns.status.enumValues).openapi({
      description: "The run's status: `pending` until the job picks it up.",
      example: "pending",
    }),
    fileId: z.string().openapi({
      description:
        "The ID of the file record that keeps the upload until the job has read it. It does not appear in file lists.",
      example: "file_01m8rxfrbhfzr9r83t8d2n37cb",
    }),
  }),
  responseDescription: "The queued run",
  errors: {
    404: "The upload was not found in storage, or the board does not exist or the caller cannot see it",
    409: "This upload is already registered to a file",
  },
  load: async ({ body, workspaceId, userId }) => {
    if (!csvTypes.has(body.contentType) || body.size > MAX_IMPORT_BYTES)
      throw new HTTPException(400, {
        message: "Upload a CSV file of at most 10 MB",
      });
    return {
      projects: await loadProjects({ workspaceId, userId }),
      upload: await verifyUpload(workspaceId, ["file"], body, { digest: true }),
    };
  },
  event: ({ body }, result) => ({
    type: "import.requested",
    entityType: "import_run",
    entityId: result.runId,
    payload: { fileId: result.fileId, boardId: body.boardId },
  }),
  handler: async ({ db, actor, body, loaded }) => {
    await findBoard(db, body.boardId, loaded.projects);
    await holdVerifiedUpload(db, loaded.upload);
    const [file] = await db
      .insert(files)
      .values({
        storageKey: loaded.upload.key,
        name: body.name,
        contentType: loaded.upload.contentType,
        declaredType: body.contentType,
        family: "csv",
        size: loaded.upload.size,
        sha256: loaded.upload.sha256,
        source: "import",
        uploadedById: actor.principalId,
        previewStatus: "none",
        // Hidden from file reads: the row only keeps the object referenced until the job removes it.
        deletedAt: new Date(),
      })
      .onConflictDoNothing()
      .returning({ id: files.id });
    if (!file)
      throw new HTTPException(409, {
        message: "This upload is already registered",
      });
    const [run] = await db
      .insert(importRuns)
      .values({
        source: "csv",
        fileName: body.name,
        initiatedByPrincipalId: actor.principalId,
      })
      .returning({ id: importRuns.id, status: importRuns.status });
    return { runId: run!.id, status: run!.status, fileId: file.id };
  },
});

const getRun = defineQuillsRoute({
  method: "get",
  path: "/transfer/import-runs/{runId}",
  operationId: "getQuillsImportRuns",
  summary: "Get an import run with its totals and error report",
  description:
    "Returns one import run of the workspace with its row counts and error report. Poll it after `createQuillsImport` until `status` is `completed` or `failed`. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: runParams,
  response: importRunItem,
  responseDescription: "Import run",
  errors: { 404: "No import run with this ID exists in this workspace" },
  handler: async ({ db, params }) => {
    const [run] = await db
      .select(importRunFields)
      .from(importRuns)
      .where(eq(importRuns.id, params.runId))
      .limit(1);
    if (!run) throw new HTTPException(404, { message: "Import run not found" });
    return run;
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...createRun)
  .openapi(...getRun);
