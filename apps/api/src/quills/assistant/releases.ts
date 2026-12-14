import {
  computeConfigSnapshotDigest,
  diffReleaseSnapshots,
} from "@quills/ai/releases";
import { desc, eq, inArray } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { aiEvalRuns } from "../../database/quills/schema/agent-guardrails";
import { assistantReleaseBundles } from "../../database/quills/schema/assistant-releases";
import { apiRouter, type BaseVariables } from "../../openapi";
import { defineQuillsRoute } from "../framework/define-route";
import { uniqueConflict } from "../support/conversation-model";
import { runDeterministicPolicyEval } from "./guardrails";
import {
  loadWorkspaceReleaseSnapshot,
  promoteReleaseBundle,
  rollbackReleaseBundle,
} from "./releases-ops";
import {
  EMPTY_RELEASE_SNAPSHOT,
  MAX_LIST_RELEASES,
  createReleaseBody,
  extractSnapshotDeclineTopics,
  listReleasesResponse,
  parseReleaseSnapshot,
  promoteReleaseBody,
  releaseColumns,
  releaseDetailSchema,
  releaseDiffResponse,
  releaseEvalResponse,
  releaseParams,
  rollbackReleaseBody,
  rollbackReleaseResponse,
  toReleaseDetail,
  toReleaseSummary,
  type ReleaseRow,
} from "./releases-schema";

const versionConflict = uniqueConflict(
  "Release version conflict; retry creation",
);

const listReleases = defineQuillsRoute({
  method: "get",
  path: "/assistant/releases",
  operationId: "listQuillsAssistantReleases",
  summary: "List assistant release bundles",
  description:
    "Lists the 50 newest release bundles plus active live and canary IDs.",
  action: "read",
  response: listReleasesResponse,
  responseDescription: "Workspace assistant release bundles",
  handler: async ({ db }) => {
    const [rows, active] = await Promise.all([
      db
        .select(releaseColumns)
        .from(assistantReleaseBundles)
        .orderBy(desc(assistantReleaseBundles.version))
        .limit(MAX_LIST_RELEASES),
      db
        .select({
          id: assistantReleaseBundles.id,
          status: assistantReleaseBundles.status,
        })
        .from(assistantReleaseBundles)
        .where(inArray(assistantReleaseBundles.status, ["live", "canary"]))
        .limit(2),
    ]);
    return {
      items: rows.map(toReleaseSummary),
      liveReleaseId: active.find((r) => r.status === "live")?.id ?? null,
      canaryReleaseId: active.find((r) => r.status === "canary")?.id ?? null,
    };
  },
});

const createRelease = defineQuillsRoute({
  method: "post",
  path: "/assistant/releases",
  operationId: "createQuillsAssistantRelease",
  summary: "Create a draft assistant release snapshot",
  description:
    "Snapshots assistant settings, skills, guidance rules, and decline topics into a new draft release.",
  action: "manage_settings",
  body: createReleaseBody,
  response: releaseDetailSchema,
  responseDescription: "The created draft release bundle",
  errors: { 409: "Concurrent version allocation conflict" },
  event: (_input, result) => ({
    type: "assistant_release.created",
    entityType: "assistant_release",
    entityId: result.id,
    payload: {
      version: String(result.version),
      snapshotDigest: result.snapshotDigest,
    },
  }),
  handler: async ({ db, actor, body }) => {
    const snapshot = await loadWorkspaceReleaseSnapshot(db);
    const snapshotDigest = computeConfigSnapshotDigest(snapshot);
    const [latest] = await db
      .select({ version: assistantReleaseBundles.version })
      .from(assistantReleaseBundles)
      .orderBy(desc(assistantReleaseBundles.version))
      .limit(1);
    const [created] = await db
      .insert(assistantReleaseBundles)
      .values({
        version: (latest?.version ?? 0) + 1,
        name: body.name,
        notes: body.notes ?? null,
        status: "draft",
        rolloutPercent: 0,
        snapshotDigest,
        configSnapshot: snapshot as unknown as Record<string, unknown>,
        createdByPrincipalId: actor.principalId,
      })
      .returning(releaseColumns)
      .catch(versionConflict);
    return toReleaseDetail(created!);
  },
});

const getRelease = defineQuillsRoute({
  method: "get",
  path: "/assistant/releases/{releaseId}",
  operationId: "getQuillsAssistantRelease",
  summary: "Get an assistant release bundle",
  description:
    "Returns a single workspace assistant release bundle and snapshot summary.",
  action: "read",
  params: releaseParams,
  response: releaseDetailSchema,
  responseDescription: "Assistant release bundle detail",
  errors: { 404: "Assistant release bundle not found" },
  handler: async ({ db, params }) => {
    const [row] = await db
      .select(releaseColumns)
      .from(assistantReleaseBundles)
      .where(eq(assistantReleaseBundles.id, params.releaseId))
      .limit(1);
    if (!row)
      throw new HTTPException(404, { message: "Release bundle not found" });
    return toReleaseDetail(row);
  },
});

const diffRelease = defineQuillsRoute({
  method: "get",
  path: "/assistant/releases/{releaseId}/diff",
  operationId: "diffQuillsAssistantRelease",
  summary:
    "Diff an assistant release bundle against active live or parent release",
  description:
    "Computes added, removed, and changed keys against the baseline release.",
  action: "read",
  params: releaseParams,
  response: releaseDiffResponse,
  responseDescription: "Structured configuration diff",
  errors: { 404: "Assistant release bundle not found" },
  handler: async ({ db, params }) => {
    const [target] = await db
      .select(releaseColumns)
      .from(assistantReleaseBundles)
      .where(eq(assistantReleaseBundles.id, params.releaseId))
      .limit(1);
    if (!target)
      throw new HTTPException(404, { message: "Release bundle not found" });
    const [liveRow] = await db
      .select(releaseColumns)
      .from(assistantReleaseBundles)
      .where(eq(assistantReleaseBundles.status, "live"))
      .limit(1);
    let baseRow: ReleaseRow | undefined =
      liveRow && liveRow.id !== target.id ? liveRow : undefined;
    if (!baseRow && target.parentReleaseId) {
      const [parent] = await db
        .select(releaseColumns)
        .from(assistantReleaseBundles)
        .where(eq(assistantReleaseBundles.id, target.parentReleaseId))
        .limit(1);
      baseRow = parent;
    }
    const diff = diffReleaseSnapshots(
      baseRow
        ? parseReleaseSnapshot(baseRow.configSnapshot)
        : EMPTY_RELEASE_SNAPSHOT,
      parseReleaseSnapshot(target.configSnapshot),
    );
    return {
      releaseId: target.id,
      baseReleaseId: baseRow?.id ?? null,
      ...diff,
    };
  },
});

const evalRelease = defineQuillsRoute({
  method: "post",
  path: "/assistant/releases/{releaseId}/eval",
  operationId: "runQuillsAssistantReleaseEval",
  summary: "Run deterministic guardrail evaluation against a release bundle",
  description:
    "Runs deterministic guardrail checks, saves an ai_eval_runs row, and links it.",
  action: "manage_settings",
  params: releaseParams,
  response: releaseEvalResponse,
  responseDescription: "Recorded release evaluation run",
  errors: { 404: "Assistant release bundle not found" },
  event: ({ params }, result) => ({
    type: "assistant_eval.recorded",
    entityType: "ai_eval_run",
    entityId: result.evalRunId,
    payload: {
      releaseId: params.releaseId,
      passed: String(result.passed),
      snapshotDigest: result.snapshotDigest,
    },
  }),
  handler: async ({ db, params }) => {
    const [bundle] = await db
      .select(releaseColumns)
      .from(assistantReleaseBundles)
      .where(eq(assistantReleaseBundles.id, params.releaseId))
      .for("update");
    if (!bundle)
      throw new HTTPException(404, { message: "Release bundle not found" });
    const topics = extractSnapshotDeclineTopics(bundle.configSnapshot);
    const evalResult = runDeterministicPolicyEval(topics);
    const [evalRow] = await db
      .insert(aiEvalRuns)
      .values({
        channel: "all",
        model: "deterministic-replay",
        promptHash: bundle.snapshotDigest,
        totalCases: evalResult.totalCases,
        passedCases: evalResult.passedCases,
        groundingScore: evalResult.groundingScore,
        escalationScore: evalResult.escalationScore,
        declineScore: evalResult.declineScore,
        passed: evalResult.passed,
        details: evalResult.details,
      })
      .returning({ id: aiEvalRuns.id, passed: aiEvalRuns.passed });
    await db
      .update(assistantReleaseBundles)
      .set({ evalRunId: evalRow!.id, updatedAt: new Date() })
      .where(eq(assistantReleaseBundles.id, bundle.id));
    return {
      releaseId: bundle.id,
      evalRunId: evalRow!.id,
      passed: evalRow!.passed,
      snapshotDigest: bundle.snapshotDigest,
      results: {
        totalCases: evalResult.totalCases,
        passedCases: evalResult.passedCases,
        groundingScore: evalResult.groundingScore,
        escalationScore: evalResult.escalationScore,
        declineScore: evalResult.declineScore,
        details: evalResult.details,
      },
    };
  },
});

const promoteRelease = defineQuillsRoute({
  method: "post",
  path: "/assistant/releases/{releaseId}/promote",
  operationId: "promoteQuillsAssistantRelease",
  summary: "Promote an assistant release bundle to canary or live",
  description:
    "Enforces mandatory eval-gate and digest matching before atomic promotion.",
  action: "manage_settings",
  params: releaseParams,
  body: promoteReleaseBody,
  response: releaseDetailSchema,
  responseDescription: "The promoted release bundle",
  errors: {
    404: "Assistant release bundle not found",
    409: "Eval gate failed, digest stale, or invalid promotion transition",
  },
  event: (_input, result) => ({
    type: "assistant_release.promoted",
    entityType: "assistant_release",
    entityId: result.id,
    payload: {
      status: result.status,
      rolloutPercent: String(result.rolloutPercent),
      version: String(result.version),
    },
  }),
  handler: ({ db, actor, params, body }) =>
    promoteReleaseBundle(db, {
      releaseId: params.releaseId,
      principalId: actor.principalId,
      targetStatus: body.targetStatus,
      rolloutPercent: body.rolloutPercent,
    }),
});

const rollbackRelease = defineQuillsRoute({
  method: "post",
  path: "/assistant/releases/{releaseId}/rollback",
  operationId: "rollbackQuillsAssistantRelease",
  summary: "Roll back active assistant releases to a prior version",
  description:
    "Marks current live/canary rolled_back and restores target prior release to live.",
  action: "manage_settings",
  params: releaseParams,
  body: rollbackReleaseBody,
  response: rollbackReleaseResponse,
  responseDescription: "Rolled-back release IDs and restored live release",
  errors: {
    404: "Release bundle or rollback target not found",
    409: "No prior release available or invalid rollback target",
  },
  event: (_input, result) => ({
    type: "assistant_release.rolled_back",
    entityType: "assistant_release",
    entityId: result.restoredRelease.id,
    payload: {
      restoredVersion: String(result.restoredRelease.version),
      rolledBackCount: String(result.rolledBackIds.length),
    },
  }),
  handler: ({ db, actor, params, body }) =>
    rollbackReleaseBundle(db, {
      releaseId: params.releaseId,
      principalId: actor.principalId,
      targetReleaseId: body.targetReleaseId,
    }),
});

export const assistantReleasesRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...listReleases)
  .openapi(...createRelease)
  .openapi(...getRelease)
  .openapi(...diffRelease)
  .openapi(...evalRelease)
  .openapi(...promoteRelease)
  .openapi(...rollbackRelease);

export default assistantReleasesRouter;
