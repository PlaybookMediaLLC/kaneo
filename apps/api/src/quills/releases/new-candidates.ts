// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { ne } from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import { verifiedReleases } from "../../database/quills/schema/releases";
import type { Database } from "../framework/define-route";
import type {
  TaskShippedRef,
  VerifiedReleaseRow,
  VerifyReleaseInput,
} from "./release-types";

type PriorRelease = Pick<
  VerifiedReleaseRow,
  "source" | "status" | "taskIds" | "shippedRefs"
>;

export interface PriorShipped {
  shippedRefs: Set<string>;
  legacyTaskIds: Set<string>;
  allTaskIds: Set<string>;
}

export interface NewCandidates {
  taskIds: string[];
  shippedRefs: string[];
}

export function summarizePriorReleases(
  priorRows: readonly PriorRelease[],
  ignoreDeploymentDrafts: boolean,
): PriorShipped {
  const prior: PriorShipped = {
    shippedRefs: new Set(),
    legacyTaskIds: new Set(),
    allTaskIds: new Set(),
  };
  const counted = priorRows.filter(
    (row) =>
      !(
        ignoreDeploymentDrafts &&
        row.source === "github_deployment" &&
        row.status === "draft"
      ),
  );
  for (const row of counted) {
    const refs = Array.isArray(row.shippedRefs) ? row.shippedRefs : [];
    const tasks = Array.isArray(row.taskIds) ? row.taskIds : [];
    for (const taskId of tasks) prior.allTaskIds.add(taskId);
    if (refs.length > 0) {
      for (const ref of refs) prior.shippedRefs.add(ref);
    } else {
      for (const taskId of tasks) prior.legacyTaskIds.add(taskId);
    }
  }
  return prior;
}

export function excludePriorShipped(
  extraTaskIds: readonly string[] | undefined,
  rawTaskRefs: readonly TaskShippedRef[],
  rawTaskIds: readonly string[],
  prior: PriorShipped,
): NewCandidates {
  if (rawTaskRefs.length === 0) {
    return {
      taskIds: rawTaskIds.filter((taskId) => !prior.allTaskIds.has(taskId)),
      shippedRefs: [],
    };
  }
  const kept = rawTaskRefs.filter(
    (entry) =>
      !prior.shippedRefs.has(entry.ref) &&
      !prior.legacyTaskIds.has(entry.taskId),
  );
  const taskIds = new Set(kept.map((entry) => entry.taskId));
  for (const extraTaskId of extraTaskIds ?? []) {
    if (extraTaskId && !prior.allTaskIds.has(extraTaskId)) {
      taskIds.add(extraTaskId);
    }
  }
  return {
    taskIds: [...taskIds],
    shippedRefs: [...new Set(kept.map((entry) => entry.ref))],
  };
}

export async function filterNewCandidates(
  db: Database,
  input: VerifyReleaseInput,
  excludeReleaseId?: TypeId<"verified_release">,
): Promise<NewCandidates> {
  const rawTaskRefs = (input.taskRefs ?? []).filter(
    (entry) => Boolean(entry.taskId) && Boolean(entry.ref),
  );
  const rawTaskIds = [
    ...new Set([
      ...(input.taskIds ?? []).filter(Boolean),
      ...rawTaskRefs.map((entry) => entry.taskId),
    ]),
  ];
  if (!input.excludePreviouslyVerified) {
    return {
      taskIds: rawTaskIds,
      shippedRefs: [...new Set(rawTaskRefs.map((entry) => entry.ref))],
    };
  }

  const priorRows = await db
    .select({
      id: verifiedReleases.id,
      source: verifiedReleases.source,
      status: verifiedReleases.status,
      taskIds: verifiedReleases.taskIds,
      shippedRefs: verifiedReleases.shippedRefs,
    })
    .from(verifiedReleases)
    .where(
      excludeReleaseId ? ne(verifiedReleases.id, excludeReleaseId) : undefined,
    );

  const ignoreDeploymentDrafts =
    input.source === "github_release" || input.source === "github_tag";
  return excludePriorShipped(
    input.taskIds,
    rawTaskRefs,
    rawTaskIds,
    summarizePriorReleases(priorRows, ignoreDeploymentDrafts),
  );
}
