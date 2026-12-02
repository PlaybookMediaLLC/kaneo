import { and, desc, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { jobQueue } from "../../database/quills/schema/job-queue";
import { auditLog } from "../../database/quills/schema/audit-log";
import { defineQuillsRoute } from "../framework/define-route";

const listJobs = defineQuillsRoute({
  method: "get",
  path: "/jobs",
  operationId: "listQuillsJobs",
  summary: "List recent background jobs",
  description:
    "Lists the workspace's background jobs (event delivery, workflow runs, webhooks, mail, notifications, domain checks, wipes, transfers and AI work), newest first. Pages with `before`: pass the previous page's `nextCursor`. Job payloads are never returned. Finished jobs are pruned after the job retention period (7 days by default). Requires the `manage_settings` permission.",
  action: "manage_settings",
  query: z.object({
    before: z
      .string()
      .max(19)
      .regex(/^\d+$/)
      .refine((value) => value.length < 19 || value <= "9223372036854775807")
      .optional()
      .openapi({
        description:
          "A cursor: only jobs queued before the job with this internal `id` are listed. Pass the previous page's `nextCursor`; leave it out for the first page.",
        example: "1042",
      }),
    limit: z.coerce.number().int().min(1).max(100).default(50).openapi({
      description: "The maximum number of jobs to return. Default 50.",
      example: 50,
    }),
  }),
  response: z.object({
    jobs: z
      .array(
        z.object({
          id: z.string().openapi({
            description:
              "The job's internal sequence number, a decimal string that grows in queue order. Use it as a `before` cursor.",
            example: "1042",
          }),
          jobId: z.string().openapi({
            description:
              "The job ID, stable across attempts. Pass it to `retryQuillsJob`.",
            example: "job_01m8rxfrbhfzr9r8468n432v52",
          }),
          queue: z.string().openapi({
            description:
              "The queue that names the job's handler, such as event delivery, mail or webhooks.",
          }),
          status: z.string().openapi({
            description:
              "`pending`: waiting to run. `running`: claimed by a worker. `succeeded`: finished. `failed`: out of attempts or failed for good; `lastError` says why.",
            example: "failed",
          }),
          attempts: z.number().openapi({
            description: "How many times a worker has claimed the job.",
            example: 3,
          }),
          maxAttempts: z.number().openapi({
            description:
              "How many attempts the job gets before it fails. 1: at most once.",
            example: 3,
          }),
          lastError: z.string().nullable().openapi({
            description:
              "The error from the most recent failed attempt. Null when none is recorded; a manual retry clears it.",
            example: "Webhook endpoint answered 500",
          }),
        }),
      )
      .openapi({ description: "One page of jobs, most recently queued first" }),
    nextCursor: z.string().nullable().openapi({
      description:
        "The `before` value for the next page. Null on the last page.",
      example: "993",
    }),
  }),
  responseDescription: "Recent jobs, newest first",
  errors: { 403: "The caller lacks the `manage_settings` permission" },
  handler: async ({ db, query: { before, limit } }) => {
    const rows = await db
      .select({
        id: jobQueue.id,
        jobId: jobQueue.jobId,
        queue: jobQueue.queue,
        status: jobQueue.status,
        attempts: jobQueue.attempts,
        maxAttempts: jobQueue.maxAttempts,
        lastError: jobQueue.lastError,
      })
      .from(jobQueue)
      .where(before ? sql`${jobQueue.id}<${BigInt(before)}` : undefined)
      .orderBy(desc(jobQueue.id))
      .limit(limit + 1);
    return {
      jobs: rows.slice(0, limit).map((row) => ({ ...row, id: String(row.id) })),
      nextCursor: rows.length > limit ? String(rows[limit - 1]!.id) : null,
    };
  },
});

const retryJob = defineQuillsRoute({
  method: "post",
  path: "/jobs/{jobId}/retry",
  operationId: "retryQuillsJob",
  summary: "Retry a failed event delivery job",
  description:
    "Puts a failed event delivery job back in the queue to run now, with its attempts reset to 0 and its last error cleared. Only failed jobs of the event delivery queue can be retried. The worker then processes the event again; follow-up jobs that it already queued are not queued twice. Writes a `job.retried` audit entry. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: z.object({
    jobId: z.string().min(1).max(200).openapi({
      description: "The job ID (`jobId` in the job list).",
      example: "job_01m8rxfrbhfzr9r8468n432v52",
    }),
  }),
  response: z.object({
    retried: z.boolean().openapi({
      description: "Always true: the job is pending again.",
      example: true,
    }),
  }),
  responseDescription: "Job queued",
  errors: {
    403: "The caller lacks the `manage_settings` permission",
    409: "No failed event delivery job has this ID in the workspace",
  },
  event: {
    none: "A retry records an audit entry only; job.retried is not in the event catalogue.",
  },
  handler: async ({ db, actor, params: { jobId } }) => {
    const rows = await db
      .update(jobQueue)
      .set({
        status: "pending",
        attempts: 0,
        runAt: new Date(),
        lastError: null,
        finishedAt: null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(jobQueue.jobId, jobId),
          eq(jobQueue.status, "failed"),
          eq(jobQueue.queue, "quills.event"),
        ),
      )
      .returning({ id: jobQueue.id });
    if (!rows.length)
      throw new HTTPException(409, {
        message: "Job is not a failed registered job",
      });
    await db.insert(auditLog).values({
      eventType: "job.retried",
      actorType: "user",
      actorPrincipalId: actor.principalId,
      targetType: "job",
      targetId: jobId,
      channel: "api",
    });
    return { retried: true };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listJobs)
  .openapi(...retryJob);
