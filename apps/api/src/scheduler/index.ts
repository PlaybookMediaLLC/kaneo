import {
  disableQuillsAutoWake,
  enableQuillsAutoWake,
  runQuillsJobs,
} from "../quills/jobs/worker";
import { runQuillsRetention } from "../quills/jobs/retention";
import { maintainPageViewPartitions } from "../database/quills/page-view-partitions";
import { resolveDatabaseConnectionString } from "../database/resolve-database-url";
import { retryStorageCleanup } from "../storage/cleanup-queue";
import { trackEventWork } from "../events/pending";
import { cleanupDraftUploads } from "./draft-upload-cleanup";
import { replayGithubMoves } from "../plugins/github/services/replay-github-moves";
import { replayDeferredIssueOpens } from "../plugins/sync/replay-deferred-issue-opens";
import { replayDeferredIssueEdits } from "../plugins/github/services/deferred-issue-edits";
import { replayDeferredLabelFields } from "../plugins/sync/replay-deferred-label-fields";
import * as Sentry from "@sentry/node";
import { Cron } from "croner";
import { SpanStatusCode } from "@opentelemetry/api";
import { emitOtelLog, safeErrorType, withSpan } from "../otel";
import { checkDueDateReminders } from "./due-date-reminders";
import { checkProjectWebhookReminders } from "./project-webhook-reminders";
import { reconcileWorkspaceSeats } from "./seat-reconciliation";
import { checkTrialReminders } from "./trial-reminders";
import { reconcileTangledRepositories } from "./tangled-branch-reconciliation";

const jobs: Cron[] = [];

type JobOutcome = { degraded?: boolean };

// Cron jobs swallow their operational failures (per-item try/catch) so they
// can keep processing the rest of the batch. Reporting Sentry status purely
// from the thrown-rejection channel would always show "ok" for any partially
// failed run. Inspect the returned outcome instead so handled failures light
// up the monitor without aborting the rest of the work. Unexpected throws are
// captured as exception events and swallowed so one bad tick can't take down
// the scheduler via an unhandled rejection.
function withCheckIn<T>(
  name: string,
  fn: () => Promise<T>,
  minOkIntervalMs = 0,
) {
  let lastOkAt = 0;
  return async (): Promise<void> => {
    const checkInId =
      minOkIntervalMs > 0
        ? undefined
        : Sentry.captureCheckIn({
            monitorSlug: name,
            status: "in_progress",
          });
    try {
      await withSpan("cron.job", { "albus.cron.job": name }, async (span) => {
        const result = await trackEventWork(fn());
        const degraded = Boolean(
          (result as JobOutcome | null | undefined)?.degraded,
        );
        span.setAttribute("albus.cron.degraded", degraded);
        if (degraded) {
          span.setStatus({
            code: SpanStatusCode.ERROR,
            message: "degraded",
          });
          emitOtelLog("warn", "cron.job.degraded", { job: name });
        }
        if (degraded || minOkIntervalMs <= 0) {
          Sentry.captureCheckIn({
            ...(checkInId ? { checkInId } : {}),
            monitorSlug: name,
            status: degraded ? "error" : "ok",
          });
        } else if (Date.now() - lastOkAt >= minOkIntervalMs) {
          lastOkAt = Date.now();
          Sentry.captureCheckIn({ monitorSlug: name, status: "ok" });
        }
      });
    } catch (error) {
      Sentry.captureException(error, { tags: { area: "cron", job: name } });
      Sentry.captureCheckIn({
        ...(checkInId ? { checkInId } : {}),
        monitorSlug: name,
        status: "error",
      });
      emitOtelLog("error", "cron.job.failed", {
        job: name,
        error_type: safeErrorType(error),
      });
      console.error(`Cron job ${name} failed`, error);
    }
  };
}

export function initializeScheduler(): void {
  enableQuillsAutoWake();
  jobs.push(
    new Cron(
      "*/10 * * * * *",
      { protect: true },
      withCheckIn("quills-jobs", runQuillsJobs, 5 * 60_000),
    ),
  );
  jobs.push(
    new Cron(
      "43 * * * *",
      { protect: true },
      withCheckIn("quills-retention", runQuillsRetention),
    ),
  );
  jobs.push(
    new Cron(
      "7 0 * * *",
      { protect: true, timezone: "UTC" },
      withCheckIn("quills-page-view-partitions", () =>
        maintainPageViewPartitions(
          process.env.QUILLS_MIGRATION_DATABASE_URL ||
            resolveDatabaseConnectionString(),
        ),
      ),
    ),
  );
  jobs.push(
    new Cron(
      "* * * * *",
      { protect: true },
      withCheckIn("deferred-issue-opens", replayDeferredIssueOpens),
    ),
  );
  jobs.push(
    new Cron(
      "* * * * *",
      { protect: true },
      withCheckIn("github-move-recovery", replayGithubMoves),
    ),
  );
  jobs.push(
    new Cron(
      "* * * * *",
      { protect: true },
      withCheckIn(
        "tangled-branch-reconciliation",
        reconcileTangledRepositories,
      ),
    ),
  );
  jobs.push(
    new Cron(
      "* * * * *",
      { protect: true },
      withCheckIn("deferred-issue-edits", replayDeferredIssueEdits),
    ),
  );
  jobs.push(
    new Cron(
      "* * * * *",
      { protect: true },
      withCheckIn("deferred-label-fields", replayDeferredLabelFields),
    ),
  );
  jobs.push(
    new Cron(
      "*/5 * * * *",
      { protect: true },
      withCheckIn("storage-cleanup", retryStorageCleanup),
    ),
  );
  jobs.push(
    new Cron(
      "31 * * * *",
      { protect: true },
      withCheckIn("draft-upload-cleanup", cleanupDraftUploads),
    ),
  );
  jobs.push(
    new Cron(
      "*/5 * * * *",
      { protect: true },
      withCheckIn("due-date-reminders", checkDueDateReminders),
    ),
  );
  jobs.push(
    new Cron(
      "*/5 * * * *",
      { protect: true },
      withCheckIn("project-webhook-reminders", checkProjectWebhookReminders),
    ),
  );
  jobs.push(
    new Cron(
      "17 * * * *",
      { protect: true },
      withCheckIn("seat-reconciliation", reconcileWorkspaceSeats),
    ),
  );
  jobs.push(
    new Cron(
      "23 * * * *",
      { protect: true },
      withCheckIn("trial-reminders", checkTrialReminders),
    ),
  );
  console.log(
    "⏰ Scheduler started (deferred integration edits every minute, reminders every 5 minutes, seat reconciliation and trial reminders hourly)",
  );
}

export function shutdownScheduler(): void {
  disableQuillsAutoWake();
  for (const job of jobs) {
    job.stop();
  }
  jobs.length = 0;
}
