import {
  computeConfigSnapshotDigest,
  diffReleaseSnapshots,
  hashRolloutBucket,
} from "@quills/ai/releases";
import { HTTPException } from "hono/http-exception";
import { describe, expect, it } from "vite-plus/test";
import type { Database } from "../../database/quills/client";
import type { AssistantReleaseBundle } from "../../database/quills/schema/assistant-releases";
import { boundedInputIssues } from "../framework/bounded-inputs";
import { registry } from "../framework/registry";
import { resolveEffectiveReleaseForConversation } from "./engine/release-resolver";
import { assistantReleasesRouter } from "./releases";
import * as releaseFixtures from "./releases.fixture";
import {
  EMPTY_RELEASE_SNAPSHOT,
  releaseDetailSchema,
  resolveRollbackTarget,
  toReleaseDetail,
  verifyPromotionGate,
  type ReleaseRow,
} from "./releases-schema";

function makeReleaseRow(overrides: Partial<ReleaseRow> = {}): ReleaseRow {
  const now = new Date("2026-12-01T12:00:00.000Z");
  const snapshot = {
    ...EMPTY_RELEASE_SNAPSHOT,
    declineTopics: [
      {
        slug: "refunds",
        label: "Refunds",
        policy: "quote_only" as const,
        examples: ["refund"],
        enabled: true,
      },
    ],
  };
  return {
    id: "ai_rel_01m8rxzh33enbtnx8a0c6f45yt" as ReleaseRow["id"],
    version: 1,
    name: "Release v1",
    notes: "Initial snapshot",
    status: "draft",
    rolloutPercent: 0,
    snapshotDigest: computeConfigSnapshotDigest(snapshot),
    configSnapshot: snapshot as unknown as Record<string, unknown>,
    evalRunId: null,
    parentReleaseId: null,
    createdByPrincipalId: null,
    publishedByPrincipalId: null,
    publishedAt: null,
    rolledBackAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeSelectDb(rows: unknown[]): Database {
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => rows,
          for: async () => rows,
        }),
      }),
    }),
  } as unknown as Database;
}

describe("Staged Releases & Gradual Rollout (C2)", () => {
  it("registers bounded routes with matching contract fixtures for every operationId", () => {
    expect(assistantReleasesRouter).toBeDefined();
    const routes = [...registry.keys()].filter((route) =>
      route.path.startsWith("/assistant/releases"),
    );
    expect(routes).toHaveLength(7);

    const fixtureNames = new Set(Object.keys(releaseFixtures));
    for (const route of routes) {
      expect(boundedInputIssues(route)).toEqual([]);
      expect(fixtureNames.has(route.operationId)).toBe(true);
      if (route.method !== "get") {
        expect(typeof route.event).toBe("function");
      }
    }
  });

  it("produces closed release detail payloads and deterministic snapshot diffs", () => {
    const row = makeReleaseRow();
    const detail = toReleaseDetail(row);
    const parsed = releaseDetailSchema.parse(detail);
    expect(parsed.snapshotSummary.declineTopicCount).toBe(1);
    expect(parsed.snapshotDigest).toBe(row.snapshotDigest);

    const updatedSnapshot = {
      ...EMPTY_RELEASE_SNAPSHOT,
      declineTopics: [
        {
          slug: "refunds",
          label: "Refunds",
          policy: "always_handoff" as const,
          examples: ["refund"],
          enabled: true,
        },
        {
          slug: "legal",
          label: "Legal",
          policy: "always_handoff" as const,
          examples: ["lawsuit"],
          enabled: true,
        },
      ],
    };
    const diff = diffReleaseSnapshots(
      row.configSnapshot as typeof EMPTY_RELEASE_SNAPSHOT,
      updatedSnapshot,
    );
    expect(diff.hasChanges).toBe(true);
    expect(diff.declineTopics.added).toEqual(["legal"]);
    expect(diff.declineTopics.changed).toEqual(["refunds"]);
    expect(diff.declineTopics.labels).toEqual({
      legal: "Legal",
      refunds: "Refunds",
    });
    expect(diff.beforeDigest).not.toBe(diff.afterDigest);
  });

  it("denies promotion with 409 when eval is missing or failed (eval-gate invariant)", async () => {
    const unEvaluated = makeReleaseRow({ evalRunId: null });
    await expect(
      verifyPromotionGate(makeSelectDb([]), unEvaluated, "canary", 10),
    ).rejects.toThrowError(HTTPException);

    try {
      await verifyPromotionGate(makeSelectDb([]), unEvaluated, "canary", 10);
    } catch (error) {
      expect(error).toBeInstanceOf(HTTPException);
      expect((error as HTTPException).status).toBe(409);
      expect((error as HTTPException).message).toContain("eval_not_passed");
    }

    const withFailedEval = makeReleaseRow({
      evalRunId:
        "ai_eval_run_01m8rxzh33enbtnx8q1szkkjzv" as ReleaseRow["evalRunId"],
    });
    const failedEvalDb = makeSelectDb([
      { passed: false, promptHash: withFailedEval.snapshotDigest },
    ]);
    await expect(
      verifyPromotionGate(failedEvalDb, withFailedEval, "live", 100),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("denies promotion with 409 when eval digest is stale (stale-digest invariant)", async () => {
    const bundle = makeReleaseRow({
      evalRunId:
        "ai_eval_run_01m8rxzh33enbtnx8q1szkkjzv" as ReleaseRow["evalRunId"],
    });
    const staleEvalDb = makeSelectDb([
      { passed: true, promptHash: "0000000000000000" },
    ]);

    try {
      await verifyPromotionGate(staleEvalDb, bundle, "live", 100);
      expect.unreachable("Expected stale digest promotion to throw 409");
    } catch (error) {
      expect(error).toBeInstanceOf(HTTPException);
      expect((error as HTTPException).status).toBe(409);
      expect((error as HTTPException).message).toContain(
        "eval_digest_mismatch",
      );
    }
  });

  it("allows promotion when passing eval matches snapshotDigest and enforces canary rollout bounds", async () => {
    const bundle = makeReleaseRow({
      evalRunId:
        "ai_eval_run_01m8rxzh33enbtnx8q1szkkjzv" as ReleaseRow["evalRunId"],
    });
    const passingEvalDb = makeSelectDb([
      { passed: true, promptHash: bundle.snapshotDigest },
    ]);

    expect(await verifyPromotionGate(passingEvalDb, bundle, "canary", 10)).toBe(
      10,
    );
    expect(await verifyPromotionGate(passingEvalDb, bundle, "canary", 50)).toBe(
      50,
    );
    expect(
      await verifyPromotionGate(passingEvalDb, bundle, "live", undefined),
    ).toBe(100);

    await expect(
      verifyPromotionGate(passingEvalDb, bundle, "canary", 100),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("resolves rollback restoration targets and rejects draft or parentless rollbacks", async () => {
    const priorV1 = makeReleaseRow({
      id: "ai_rel_01m8rxzh33enbtnx8a0c6f45y1" as ReleaseRow["id"],
      version: 1,
      status: "archived",
      rolloutPercent: 0,
    });
    const liveV2 = makeReleaseRow({
      id: "ai_rel_01m8rxzh33enbtnx8a0c6f45y2" as ReleaseRow["id"],
      version: 2,
      status: "live",
      rolloutPercent: 100,
      parentReleaseId: priorV1.id,
    });

    // Rolling back active live bundle restores parentReleaseId (v1)
    const restoredFromParent = await resolveRollbackTarget(
      makeSelectDb([priorV1]),
      liveV2,
      undefined,
    );
    expect(restoredFromParent.id).toBe(priorV1.id);
    expect(restoredFromParent.version).toBe(1);

    // Rolling back directly to an archived release restores that release
    const restoredDirectly = await resolveRollbackTarget(
      makeSelectDb([]),
      priorV1,
      undefined,
    );
    expect(restoredDirectly.id).toBe(priorV1.id);

    // Explicit targetReleaseId resolves that prior release
    const restoredExplicit = await resolveRollbackTarget(
      makeSelectDb([priorV1]),
      liveV2,
      priorV1.id,
    );
    expect(restoredExplicit.id).toBe(priorV1.id);

    // Live release with no parentReleaseId fails with 409
    const orphanLive = makeReleaseRow({
      status: "live",
      rolloutPercent: 100,
      parentReleaseId: null,
    });
    await expect(
      resolveRollbackTarget(makeSelectDb([]), orphanLive, undefined),
    ).rejects.toMatchObject({ status: 409 });

    // Rolling back a draft fails with 409
    const draft = makeReleaseRow({ status: "draft" });
    await expect(
      resolveRollbackTarget(makeSelectDb([]), draft, undefined),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("deterministically routes conversations across live and canary cohorts in release-resolver", async () => {
    const live = {
      ...makeReleaseRow({
        id: "ai_rel_01m8rxzh33enbtnx8a0c6f45y1" as ReleaseRow["id"],
        version: 1,
        status: "live",
        rolloutPercent: 100,
      }),
      workspaceId: "ws_1",
    } as AssistantReleaseBundle;
    const canary = {
      ...makeReleaseRow({
        id: "ai_rel_01m8rxzh33enbtnx8a0c6f45y2" as ReleaseRow["id"],
        version: 2,
        status: "canary",
        rolloutPercent: 50,
      }),
      workspaceId: "ws_1",
    } as AssistantReleaseBundle;

    const db = makeSelectDb([live, canary]);

    let canaryCount = 0;
    let liveCount = 0;
    for (let i = 0; i < 40; i += 1) {
      const convId = `conversation_01test_${i}`;
      const expectedBucket = hashRolloutBucket("ws_1", convId);
      const first = await resolveEffectiveReleaseForConversation(
        db,
        "ws_1",
        convId,
      );
      const second = await resolveEffectiveReleaseForConversation(
        db,
        "ws_1",
        convId,
      );
      expect(first).toEqual(second);
      expect(first?.bucket).toBe(expectedBucket);
      if (expectedBucket < 50) {
        expect(first?.cohort).toBe("canary");
        expect(first?.bundle.id).toBe(canary.id);
        canaryCount += 1;
      } else {
        expect(first?.cohort).toBe("live");
        expect(first?.bundle.id).toBe(live.id);
        liveCount += 1;
      }
    }
    expect(canaryCount).toBeGreaterThan(0);
    expect(liveCount).toBeGreaterThan(0);

    // No active releases returns null
    const emptyRes = await resolveEffectiveReleaseForConversation(
      makeSelectDb([]),
      "ws_1",
      "conversation_empty",
    );
    expect(emptyRes).toBeNull();
  });
});
