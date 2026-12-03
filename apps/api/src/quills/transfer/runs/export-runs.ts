import { and, eq, inArray } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../../openapi";
import { settings } from "../../../database/quills/schema/auth";
import { events } from "../../../database/quills/schema/events";
import { exportRuns } from "../../../database/quills/schema/export-runs";
import { jobQueue } from "../../../database/quills/schema/job-queue";
import {
  defineQuillsRoute,
  type Database,
  type QuillsActor,
} from "../../framework/define-route";
import {
  createDownload,
  isQuillsStorageConfigured,
} from "../../framework/files";
import { seesRevenue } from "../../feedback/schemas";
import { exportRunFields, exportRunItem } from "./data-runs";

// Export runs: the request records the run and its event; the quills.transfer job
// (jobs/handlers/transfer.ts) writes the CSV through the storage lifecycle after commit.

/** The CSV files an export run can produce. */
export const exportKinds = [
  "posts",
  "users",
  "companies",
  "conversations",
] as const;

const runParams = z.object({
  runId: flexibleToTypeIdSchema("export_run").openapi({
    description: "The ID of an export run that the caller started.",
    example: "export_run_01m8rxfrbhfzr9r837k90wcggm",
  }),
});

/** The caller's own run. Another teammate's run is not found. */
async function ownRun(
  db: Database,
  actor: QuillsActor,
  runId: z.output<typeof runParams>["runId"],
) {
  const [run] = await db
    .select({ ...exportRunFields, s3Key: exportRuns.s3Key })
    .from(exportRuns)
    .where(
      and(
        eq(exportRuns.id, runId),
        eq(exportRuns.initiatedByPrincipalId, actor.principalId),
      ),
    )
    .limit(1);
  if (!run) throw new HTTPException(404, { message: "Export run not found" });
  return run;
}

const createRun = defineQuillsRoute({
  method: "post",
  path: "/transfer/export-runs",
  operationId: "createQuillsExportWorkspace",
  summary: "Start an export run",
  description:
    "Queues a CSV export of posts, users, companies or conversations and records an `export.requested` event; a background job writes the file after commit. The file holds only rows that the caller can read: posts on boards the caller can see, no test customers and no deleted rows. The companies file has the monthly_spend column only when the caller holds the `view_revenue` permission, both at the request and when the file is built. One export runs per workspace at a time; a stuck run whose job is gone is marked failed so a new one can start. Poll `getQuillsExportRuns`, then request a download URL. Requires the `manage_settings` permission and configured file storage.",
  action: "manage_settings",
  callerActions: true,
  body: z.object({
    kind: z.enum(exportKinds).openapi({
      description:
        "Which file to build: `posts`, `users` (customers), `companies` or `conversations`.",
      example: "posts",
    }),
  }),
  response: z.object({
    runId: z.string().openapi({
      description: "The new export run's ID, in `pending` status.",
      example: "export_run_01m8rxfrbhfzr9r837k90wcggm",
    }),
  }),
  responseDescription: "The queued run",
  errors: {
    409: "Another export of this workspace is pending or running",
  },
  event: ({ body }, result, raw) => ({
    type: "export.requested",
    entityType: "export_run",
    entityId: result.runId,
    payload: {
      kind: body.kind,
      // The companies file has monthly_spend only for a holder of quills:view_revenue (#79).
      revenue: String((raw as { revenue: boolean }).revenue),
    },
  }),
  handler: async ({ db, actor, body, actions }) => {
    if (!isQuillsStorageConfigured())
      throw new HTTPException(503, {
        message: "File storage is not configured",
      });
    // The one active run (a partial unique index) holds the workspace's export slot. When no live job
    // will settle it (its job failed or was removed), fail it now; clearing its key lets the storage
    // trigger queue a partial file for cleanup. A pending or running job, even with an expired
    // lease, still settles its run, so this never touches a run that a worker can finish.
    const [active] = await db
      .select({ id: exportRuns.id })
      .from(exportRuns)
      .where(inArray(exportRuns.status, ["pending", "running"]));
    const [live] = active
      ? await db
          .select({ id: jobQueue.id })
          .from(events)
          .innerJoin(jobQueue, eq(jobQueue.dedupeKey, events.eventId))
          .where(
            and(
              eq(events.entityType, "export_run"),
              eq(events.entityId, active.id),
              eq(events.type, "export.requested"),
              inArray(jobQueue.queue, ["quills.event", "quills.transfer"]),
              inArray(jobQueue.status, ["pending", "running"]),
            ),
          )
          .limit(1)
      : [];
    if (active && !live)
      await db
        .update(exportRuns)
        .set({
          status: "failed",
          error: "The export stopped before it finished",
          s3Key: null,
          finishedAt: new Date(),
        })
        .where(
          and(
            eq(exportRuns.id, active.id),
            inArray(exportRuns.status, ["pending", "running"]),
          ),
        );
    const [workspace] = await db.select({ slug: settings.slug }).from(settings);
    if (!workspace) throw new Error("Albus settings were not initialized");
    const [run] = await db
      .insert(exportRuns)
      .values({
        fileName: `${body.kind}-${workspace.slug}-${new Date().toISOString().slice(0, 10)}.csv`,
        initiatedByPrincipalId: actor.principalId,
      })
      // The partial unique index allows one pending or running run per workspace.
      .onConflictDoNothing()
      .returning({ id: exportRuns.id });
    if (!run)
      throw new HTTPException(409, { message: "An export is already running" });
    return { runId: run.id, revenue: seesRevenue(actions) };
  },
});

const getRun = defineQuillsRoute({
  method: "get",
  path: "/transfer/export-runs/{runId}",
  operationId: "getQuillsExportRuns",
  summary: "Get one of the caller's export runs",
  description:
    "Returns the run's status, file details and expiry. Poll it after `createQuillsExportWorkspace` until `status` is `completed` or `failed`. Another teammate's run is not found. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: runParams,
  response: exportRunItem,
  responseDescription: "Export run",
  errors: {
    404: "No export run with this ID was started by the caller in this workspace",
  },
  handler: async ({ db, actor, params }) => {
    const { s3Key: _, ...run } = await ownRun(db, actor, params.runId);
    return run;
  },
});

const download = defineQuillsRoute({
  method: "get",
  path: "/transfer/export-runs/{runId}/download",
  operationId: "listQuillsExportRunsDownload",
  summary: "Get a short-lived download URL for a finished export",
  description:
    "Returns a presigned URL for the finished CSV file of one of the caller's export runs. The URL expires at `downloadExpiresAt`, set by the storage presign lifetime; request a new one after that. The file itself is removed when the run expires, 7 days after it finished. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: runParams,
  response: z.object({
    fileName: z.string().openapi({
      description: "The CSV file name, which the download also uses.",
      example: "posts-acme-2026-11-30.csv",
    }),
    downloadUrl: z.string().openapi({
      description: "The presigned URL that downloads the file.",
      example:
        "https://storage.example.com/exports/posts-acme-2026-11-30.csv?X-Amz-Signature=abc123",
    }),
    downloadExpiresAt: responseTimestamp.openapi({
      description: "When `downloadUrl` stops working.",
      example: "2026-11-30T15:05:00.000Z",
    }),
  }),
  responseDescription: "Download URL",
  errors: {
    404: "No export run with this ID was started by the caller in this workspace",
    409: "The export is still pending or running, failed, or has expired",
  },
  auditRead: ({ params }) => ({
    type: "export.downloaded",
    entityType: "export_run",
    entityId: params.runId,
    payload: {},
  }),
  handler: async ({ db, actor, params }) => {
    const run = await ownRun(db, actor, params.runId);
    if (run.status !== "completed" || !run.s3Key)
      throw new HTTPException(409, {
        message:
          run.status === "failed"
            ? "This export failed"
            : run.status === "completed"
              ? "This export has expired"
              : "This export is not ready yet",
      });
    if (!run.expiresAt || run.expiresAt <= new Date())
      throw new HTTPException(409, { message: "This export has expired" });
    return {
      fileName: run.fileName,
      ...(await createDownload({
        storageKey: run.s3Key,
        name: run.fileName,
        contentType: "text/csv",
      })),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...createRun)
  .openapi(...getRun)
  .openapi(...download);
