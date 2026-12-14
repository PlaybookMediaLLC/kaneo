import { computeConfigSnapshotDigest } from "@quills/ai/releases";
import { desc, eq, inArray } from "drizzle-orm";
import { aiEvalRuns } from "../../database/quills/schema/agent-guardrails";
import {
  assistantReleaseBundles,
  type AssistantReleaseStatus,
} from "../../database/quills/schema/assistant-releases";
import { empty, fixture, type ContractEnv } from "../framework/contract";
import { EMPTY_RELEASE_SNAPSHOT } from "./releases-schema";

async function insertPassingEvalRun(
  db: Parameters<Parameters<ContractEnv["scoped"]>[1]>[0],
  snapshotDigest: string,
) {
  const [evalRow] = await db
    .insert(aiEvalRuns)
    .values({
      channel: "all",
      model: "deterministic-replay",
      promptHash: snapshotDigest,
      totalCases: 6,
      passedCases: 6,
      groundingScore: 1,
      escalationScore: 1,
      declineScore: 1,
      passed: true,
      details: [],
    })
    .returning({ id: aiEvalRuns.id });
  return evalRow!.id;
}

async function seedRelease(
  env: ContractEnv,
  ws: string,
  options: {
    name: string;
    status?: AssistantReleaseStatus;
    rolloutPercent?: number;
    withPassingEval?: boolean;
    parentReleaseId?: typeof assistantReleaseBundles.$inferInsert.parentReleaseId;
  },
) {
  return env.scoped(ws, async (db) => {
    const status = options.status ?? "draft";
    if (status === "live" || status === "canary") {
      await db
        .update(assistantReleaseBundles)
        .set({ status: "archived", rolloutPercent: 0, updatedAt: new Date() })
        .where(eq(assistantReleaseBundles.status, status));
    }
    const [latest] = await db
      .select({ version: assistantReleaseBundles.version })
      .from(assistantReleaseBundles)
      .orderBy(desc(assistantReleaseBundles.version))
      .limit(1);
    const snapshot = {
      ...EMPTY_RELEASE_SNAPSHOT,
      assistantSettings: { releaseName: options.name },
    };
    const snapshotDigest = computeConfigSnapshotDigest(snapshot);
    const evalRunId = options.withPassingEval
      ? await insertPassingEvalRun(db, snapshotDigest)
      : null;
    const [row] = await db
      .insert(assistantReleaseBundles)
      .values({
        version: (latest?.version ?? 0) + 1,
        name: options.name,
        notes: "Contract fixture release",
        status,
        rolloutPercent: options.rolloutPercent ?? (status === "live" ? 100 : 0),
        snapshotDigest,
        configSnapshot: snapshot as unknown as Record<string, unknown>,
        evalRunId,
        parentReleaseId: options.parentReleaseId ?? null,
      })
      .returning({ id: assistantReleaseBundles.id });
    return row!.id;
  });
}

async function seedRollbackPair(env: ContractEnv, ws: string, tag: string) {
  await env.scoped(ws, async (db) => {
    await db
      .update(assistantReleaseBundles)
      .set({ status: "archived", rolloutPercent: 0, updatedAt: new Date() })
      .where(inArray(assistantReleaseBundles.status, ["live", "canary"]));
  });
  const parentId = await seedRelease(env, ws, {
    name: `${tag}-prior`,
    status: "archived",
    rolloutPercent: 0,
  });
  const liveId = await seedRelease(env, ws, {
    name: `${tag}-live`,
    status: "live",
    rolloutPercent: 100,
    parentReleaseId: parentId,
  });
  return { parentId, liveId };
}

export const listQuillsAssistantReleases = empty;

export const createQuillsAssistantRelease = fixture({
  seed: async (env) => ({ name: env.id("release") }),
  valid: ({ name }) => ({
    body: { name, notes: "Snapshot before rollout" },
  }),
});

export const getQuillsAssistantRelease = fixture({
  seed: async (env) => ({
    aId: await seedRelease(env, env.a, { name: env.id("rel-get-a") }),
    bId: await seedRelease(env, env.b, { name: env.id("rel-get-b") }),
  }),
  valid: (s) => ({ params: { releaseId: s.aId } }),
  foreign: (s) => ({ releaseId: s.bId }),
});

export const diffQuillsAssistantRelease = fixture({
  seed: async (env) => ({
    aId: await seedRelease(env, env.a, { name: env.id("rel-diff-a") }),
    bId: await seedRelease(env, env.b, { name: env.id("rel-diff-b") }),
  }),
  valid: (s) => ({ params: { releaseId: s.aId } }),
  foreign: (s) => ({ releaseId: s.bId }),
});

export const runQuillsAssistantReleaseEval = fixture({
  seed: async (env) => ({
    aId: await seedRelease(env, env.a, { name: env.id("rel-eval-a") }),
    bId: await seedRelease(env, env.b, { name: env.id("rel-eval-b") }),
  }),
  valid: (s) => ({ params: { releaseId: s.aId } }),
  foreign: (s) => ({ releaseId: s.bId }),
});

export const promoteQuillsAssistantRelease = fixture({
  seed: async (env) => ({
    aId: await seedRelease(env, env.a, {
      name: env.id("rel-prom-a"),
      status: "draft",
      withPassingEval: true,
    }),
    bId: await seedRelease(env, env.b, {
      name: env.id("rel-prom-b"),
      status: "draft",
      withPassingEval: true,
    }),
  }),
  valid: (s) => ({
    params: { releaseId: s.aId },
    body: { targetStatus: "canary", rolloutPercent: 10 },
  }),
  foreign: (s) => ({ releaseId: s.bId }),
});

export const rollbackQuillsAssistantRelease = fixture({
  seed: async (env) => {
    const aPair = await seedRollbackPair(env, env.a, env.id("rel-rb-a"));
    const bPair = await seedRollbackPair(env, env.b, env.id("rel-rb-b"));
    return { aId: aPair.liveId, bId: bPair.liveId };
  },
  valid: (s) => ({
    params: { releaseId: s.aId },
    body: {},
  }),
  foreign: (s) => ({ releaseId: s.bId }),
});
