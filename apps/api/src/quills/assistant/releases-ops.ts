// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import {
  canPromoteRelease,
  releaseConfigSnapshotSchema,
  type ReleaseConfigSnapshot,
} from "@quills/ai/releases";
import { asc, eq, inArray } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  agentDeclineTopics,
  aiEvalRuns,
} from "../../database/quills/schema/agent-guardrails";
import { agentSkills } from "../../database/quills/schema/agent-skills";
import { assistantGuidanceRules } from "../../database/quills/schema/assistant-guidance";
import { assistantReleaseBundles } from "../../database/quills/schema/assistant-releases";
import { settings } from "../../database/quills/schema/auth";
import type { Database } from "../framework/define-route";
import { readAssistantChannels } from "./guardrails";
import {
  releaseColumns,
  toReleaseDetail,
  type ReleaseRow,
} from "./releases-schema";

export async function loadWorkspaceReleaseSnapshot(
  db: Database,
): Promise<ReleaseConfigSnapshot> {
  const [settingsRows, skills, guidanceRules, declineTopics] =
    await Promise.all([
      db.select({ config: settings.assistantConfig }).from(settings).limit(1),
      db.select().from(agentSkills).orderBy(asc(agentSkills.id)).limit(100),
      db
        .select()
        .from(assistantGuidanceRules)
        .orderBy(asc(assistantGuidanceRules.id))
        .limit(100),
      db
        .select()
        .from(agentDeclineTopics)
        .orderBy(asc(agentDeclineTopics.slug))
        .limit(100),
    ]);
  const assistantConfig = settingsRows[0]?.config ?? null;
  const channelConfigs = Object.fromEntries(
    readAssistantChannels(assistantConfig).map((ch) => [
      ch.channel,
      { mode: ch.mode, confidenceThreshold: ch.confidenceThreshold },
    ]),
  );
  return releaseConfigSnapshotSchema.parse({
    schemaVersion: 1,
    assistantSettings: {
      version: assistantConfig?.version ?? 1,
      identity: assistantConfig?.identity ?? null,
      agents: assistantConfig?.agents ?? null,
    },
    channelConfigs,
    skills: skills.map((s) => ({
      id: s.id,
      name: s.name,
      enabled: s.enabled,
      description: s.whenToUse,
      prompt: s.instructions,
      config: {
        assignments: s.assignments ?? {},
        allowedTools: s.allowedTools,
      },
    })),
    guidanceRules: guidanceRules.map((r) => ({
      id: r.id,
      title: r.name,
      instruction: r.instruction,
      enabled: r.enabled,
      priority: r.priority,
    })),
    declineTopics: declineTopics.map((t) => ({
      slug: t.slug,
      label: t.label,
      policy: t.policy,
      examples: t.examples,
      enabled: t.enabled,
    })),
  });
}

export async function verifyPromotionGate(
  db: Database,
  bundle: ReleaseRow,
  targetStatus: "canary" | "live",
  requestedRollout: 10 | 50 | 100 | undefined,
): Promise<number> {
  if (targetStatus === "canary" && requestedRollout === 100) {
    throw new HTTPException(409, {
      message:
        "Canary rolloutPercent must be 10 or 50; promote to live for 100%",
    });
  }
  const rolloutPercent =
    targetStatus === "live"
      ? (requestedRollout ?? 100)
      : (requestedRollout ?? 10);
  const evalRun = bundle.evalRunId
    ? (
        await db
          .select({
            passed: aiEvalRuns.passed,
            promptHash: aiEvalRuns.promptHash,
          })
          .from(aiEvalRuns)
          .where(eq(aiEvalRuns.id, bundle.evalRunId))
          .limit(1)
      )[0]
    : undefined;
  const decision = canPromoteRelease({
    status: bundle.status,
    evalPassed: Boolean(evalRun?.passed),
    evalDigest: evalRun?.promptHash,
    bundleDigest: bundle.snapshotDigest,
    targetStatus,
    rolloutPercent,
  });
  if (!decision.allowed) {
    throw new HTTPException(409, {
      message: `Release promotion denied: ${decision.reasons.join(", ")}`,
    });
  }
  return rolloutPercent;
}

export async function resolveRollbackTarget(
  db: Database,
  requestedRow: ReleaseRow,
  explicitTargetId: typeof assistantReleaseBundles.$inferSelect.id | undefined,
): Promise<ReleaseRow> {
  if (explicitTargetId) {
    const [explicit] = await db
      .select(releaseColumns)
      .from(assistantReleaseBundles)
      .where(eq(assistantReleaseBundles.id, explicitTargetId))
      .for("update");
    if (!explicit)
      throw new HTTPException(404, { message: "Rollback target not found" });
    if (explicit.status === "draft") {
      throw new HTTPException(409, {
        message: "Cannot roll back to a draft release",
      });
    }
    return explicit;
  }
  if (requestedRow.status === "live" || requestedRow.status === "canary") {
    if (!requestedRow.parentReleaseId) {
      throw new HTTPException(409, {
        message: "No prior release available to roll back to",
      });
    }
    const [parent] = await db
      .select(releaseColumns)
      .from(assistantReleaseBundles)
      .where(eq(assistantReleaseBundles.id, requestedRow.parentReleaseId))
      .for("update");
    if (!parent)
      throw new HTTPException(404, { message: "Parent release not found" });
    return parent;
  }
  if (requestedRow.status === "draft") {
    throw new HTTPException(409, {
      message: "Cannot roll back a draft release",
    });
  }
  return requestedRow;
}

async function resolveActivePriorReleases(
  db: Database,
  bundleId: typeof assistantReleaseBundles.$inferSelect.id,
  targetStatus: "canary" | "live",
  now: Date,
) {
  const activeRows = await db
    .select({
      id: assistantReleaseBundles.id,
      status: assistantReleaseBundles.status,
    })
    .from(assistantReleaseBundles)
    .where(inArray(assistantReleaseBundles.status, ["live", "canary"]))
    .for("update");
  const priorLive = activeRows.find((r) => r.status === "live");
  const priorCanary = activeRows.find((r) => r.status === "canary");
  const toArchive =
    targetStatus === "live"
      ? priorLive && priorLive.id !== bundleId
        ? priorLive.id
        : null
      : priorCanary && priorCanary.id !== bundleId
        ? priorCanary.id
        : null;
  if (toArchive) {
    await db
      .update(assistantReleaseBundles)
      .set({ status: "archived", rolloutPercent: 0, updatedAt: now })
      .where(eq(assistantReleaseBundles.id, toArchive));
  }
  return priorLive;
}

export async function promoteReleaseBundle(
  db: Database,
  input: {
    releaseId: typeof assistantReleaseBundles.$inferSelect.id;
    principalId: typeof assistantReleaseBundles.$inferInsert.publishedByPrincipalId;
    targetStatus: "canary" | "live";
    rolloutPercent: 10 | 50 | 100 | undefined;
  },
) {
  const [bundle] = await db
    .select(releaseColumns)
    .from(assistantReleaseBundles)
    .where(eq(assistantReleaseBundles.id, input.releaseId))
    .for("update");
  if (!bundle)
    throw new HTTPException(404, { message: "Release bundle not found" });
  const rolloutPercent = await verifyPromotionGate(
    db,
    bundle,
    input.targetStatus,
    input.rolloutPercent,
  );
  const now = new Date();
  const priorLive = await resolveActivePriorReleases(
    db,
    bundle.id,
    input.targetStatus,
    now,
  );
  const [promoted] = await db
    .update(assistantReleaseBundles)
    .set({
      status: input.targetStatus,
      rolloutPercent,
      parentReleaseId:
        priorLive && priorLive.id !== bundle.id
          ? priorLive.id
          : bundle.parentReleaseId,
      publishedByPrincipalId: input.principalId,
      publishedAt: now,
      updatedAt: now,
    })
    .where(eq(assistantReleaseBundles.id, bundle.id))
    .returning(releaseColumns);
  return toReleaseDetail(promoted!);
}

export async function rollbackReleaseBundle(
  db: Database,
  input: {
    releaseId: typeof assistantReleaseBundles.$inferSelect.id;
    principalId: typeof assistantReleaseBundles.$inferInsert.publishedByPrincipalId;
    targetReleaseId: typeof assistantReleaseBundles.$inferSelect.id | undefined;
  },
) {
  const [requested] = await db
    .select(releaseColumns)
    .from(assistantReleaseBundles)
    .where(eq(assistantReleaseBundles.id, input.releaseId))
    .for("update");
  if (!requested)
    throw new HTTPException(404, { message: "Release bundle not found" });
  const restoreTarget = await resolveRollbackTarget(
    db,
    requested,
    input.targetReleaseId,
  );
  const activeRows = await db
    .select({ id: assistantReleaseBundles.id })
    .from(assistantReleaseBundles)
    .where(inArray(assistantReleaseBundles.status, ["live", "canary"]))
    .for("update");
  const rolledBackIds = activeRows
    .map((row) => row.id)
    .filter((id) => id !== restoreTarget.id);
  const now = new Date();
  if (rolledBackIds.length > 0) {
    await db
      .update(assistantReleaseBundles)
      .set({
        status: "rolled_back",
        rolloutPercent: 0,
        rolledBackAt: now,
        updatedAt: now,
      })
      .where(inArray(assistantReleaseBundles.id, rolledBackIds));
  }
  const [restored] = await db
    .update(assistantReleaseBundles)
    .set({
      status: "live",
      rolloutPercent: 100,
      publishedByPrincipalId: input.principalId,
      publishedAt: now,
      updatedAt: now,
    })
    .where(eq(assistantReleaseBundles.id, restoreTarget.id))
    .returning(releaseColumns);
  return { rolledBackIds, restoredRelease: toReleaseDetail(restored!) };
}
