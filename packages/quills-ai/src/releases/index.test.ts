import { describe, expect, it } from "vite-plus/test";
import {
  canonicalJsonStringify,
  canPromoteRelease,
  computeConfigSnapshotDigest,
  diffReleaseSnapshots,
  hashRolloutBucket,
  releaseBundleRefSchema,
  releaseConfigSnapshotSchema,
  releaseStatusSchema,
  selectActiveReleaseBundle,
  type ReleaseBundleRef,
  type ReleaseConfigSnapshotInput,
} from "./index.js";

const snapshotV1: ReleaseConfigSnapshotInput = {
  schemaVersion: 1,
  assistantSettings: { tone: "concise", confidenceThreshold: 0.75 },
  channelConfigs: {
    whatsapp: { enabled: true, greeting: "Hello" },
    email: { enabled: true },
  },
  skills: [
    { id: "skill_order", name: "Order Lookup", enabled: true },
    { id: "skill_legacy", name: "Legacy Tool", enabled: true },
  ],
  guidanceRules: [
    {
      id: "rule_1",
      title: "Be concise",
      instruction: "Keep replies under 3 sentences.",
      enabled: true,
    },
  ],
  declineTopics: [
    {
      slug: "refunds",
      label: "Refunds",
      policy: "quote_only",
      examples: ["refund"],
      enabled: true,
    },
  ],
};

const snapshotV2: ReleaseConfigSnapshotInput = {
  schemaVersion: 1,
  assistantSettings: {
    confidenceThreshold: 0.8,
    tone: "concise",
    locale: "en",
  },
  channelConfigs: {
    whatsapp: { enabled: true, greeting: "Hi there!" },
    sms: { enabled: true },
  },
  skills: [
    { id: "skill_order", name: "Order Lookup", enabled: false },
    { id: "skill_refund", name: "Refund Status", enabled: true },
  ],
  guidanceRules: [
    {
      id: "rule_1",
      title: "Be concise",
      instruction: "Keep replies under 3 sentences.",
      enabled: true,
    },
    {
      id: "rule_2",
      title: "Cite docs",
      instruction: "Always attach source links.",
      enabled: true,
    },
  ],
  declineTopics: [
    {
      slug: "refunds",
      label: "Refunds",
      policy: "always_handoff",
      examples: ["refund", "chargeback"],
      enabled: true,
    },
  ],
};

describe("@quills/ai/releases", () => {
  it("validates release status, snapshot, and bundle ref schemas", () => {
    expect(releaseStatusSchema.safeParse("canary").success).toBe(true);
    expect(releaseStatusSchema.safeParse("unknown").success).toBe(false);
    expect(releaseConfigSnapshotSchema.safeParse(snapshotV1).success).toBe(
      true,
    );
    expect(
      releaseBundleRefSchema.safeParse({
        id: "rel_1",
        version: 1,
        status: "live",
        rolloutPercent: 100,
        configDigest: "0123456789abcdef",
      }).success,
    ).toBe(true);
  });

  it("hashes rollout buckets deterministically in 0..99 with near-uniform 0%/10%/50%/100% splits", () => {
    const first = hashRolloutBucket("ws_alpha", "conv_12345");
    const second = hashRolloutBucket("ws_alpha", "conv_12345");
    expect(first).toBe(second);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(100);

    const live: ReleaseBundleRef = {
      id: "rel_live",
      version: 1,
      status: "live",
      rolloutPercent: 100,
      configDigest: "aaaaaaaaaaaaaaaa",
    };

    const sampleSize = 5000;
    const countCanary = (rolloutPercent: number) => {
      const canary: ReleaseBundleRef = {
        id: "rel_canary",
        version: 2,
        status: "canary",
        rolloutPercent,
        configDigest: "bbbbbbbbbbbbbbbb",
      };
      let canaryHits = 0;
      for (let i = 0; i < sampleSize; i += 1) {
        const picked = selectActiveReleaseBundle({
          live,
          canary,
          workspaceId: "ws_acme",
          conversationId: `conv_${i.toString(36)}_${i}`,
        });
        if (picked?.cohort === "canary") {
          canaryHits += 1;
        }
      }
      return canaryHits;
    };

    expect(countCanary(0)).toBe(0);
    expect(countCanary(100)).toBe(sampleSize);

    const tenPct = countCanary(10) / sampleSize;
    expect(tenPct).toBeGreaterThan(0.07);
    expect(tenPct).toBeLessThan(0.13);

    const fiftyPct = countCanary(50) / sampleSize;
    expect(fiftyPct).toBeGreaterThan(0.46);
    expect(fiftyPct).toBeLessThan(0.54);

    // Returns null if neither live nor active canary exists
    expect(
      selectActiveReleaseBundle({
        live: null,
        canary: null,
        workspaceId: "ws_acme",
        conversationId: "conv_none",
      }),
    ).toBeNull();
  });

  it("computes deterministic 64-bit hex digest independent of object key ordering", () => {
    const digestA = computeConfigSnapshotDigest({
      b: 2,
      a: { y: true, x: [1, { d: 4, c: 3 }] },
    });
    const digestB = computeConfigSnapshotDigest({
      a: { x: [1, { c: 3, d: 4 }], y: true },
      b: 2,
    });
    const digestC = computeConfigSnapshotDigest({
      a: { x: [1, { c: 3, d: 5 }], y: true },
      b: 2,
    });

    expect(digestA).toMatch(/^[0-9a-f]{16}$/);
    expect(digestA).toBe(digestB);
    expect(digestA).not.toBe(digestC);

    // Date values serialize to ISO strings instead of collapsing to empty objects `{}`.
    const d1 = new Date("2026-01-01T00:00:00.000Z");
    const d2 = new Date("2026-06-01T00:00:00.000Z");
    expect(canonicalJsonStringify(d1)).toBe(JSON.stringify(d1.toISOString()));
    expect(canonicalJsonStringify({ at: d1 })).toBe(
      `{"at":${JSON.stringify(d1.toISOString())}}`,
    );
    expect(computeConfigSnapshotDigest({ at: d1 })).toBe(
      computeConfigSnapshotDigest({ at: d1.toISOString() }),
    );
    expect(computeConfigSnapshotDigest({ at: d1 })).not.toBe(
      computeConfigSnapshotDigest({ at: d2 }),
    );
  });

  it("computes structured diffs across skills, guidance rules, decline topics, channels, and settings", () => {
    const diff = diffReleaseSnapshots(snapshotV1, snapshotV2);
    expect(diff.hasChanges).toBe(true);
    expect(diff.beforeDigest).not.toBe(diff.afterDigest);
    expect(diff.skills).toEqual({
      added: ["skill_refund"],
      removed: ["skill_legacy"],
      changed: ["skill_order"],
      labels: {
        skill_refund: "Refund Status",
        skill_legacy: "Legacy Tool",
        skill_order: "Order Lookup",
      },
    });
    expect(diff.guidanceRules).toEqual({
      added: ["rule_2"],
      removed: [],
      changed: [],
      labels: {
        rule_2: "Cite docs",
      },
    });
    expect(diff.declineTopics).toEqual({
      added: [],
      removed: [],
      changed: ["refunds"],
      labels: {
        refunds: "Refunds",
      },
    });
    expect(diff.channelConfigs).toEqual({
      added: ["sms"],
      removed: ["email"],
      changed: ["whatsapp"],
      labels: {
        sms: "SMS",
        email: "Email",
        whatsapp: "WhatsApp",
      },
    });
    expect(diff.assistantSettings).toEqual({
      added: ["locale"],
      removed: [],
      changed: ["confidenceThreshold"],
      labels: {
        locale: "Locale",
        confidenceThreshold: "Confidence threshold",
      },
    });

    const noDiff = diffReleaseSnapshots(snapshotV1, snapshotV1);
    expect(noDiff.hasChanges).toBe(false);
    expect(noDiff.beforeDigest).toBe(noDiff.afterDigest);
    expect(noDiff.skills.labels).toEqual({});
  });

  it("enforces mandatory eval-gate invariant on canary and live promotion", () => {
    const digest = computeConfigSnapshotDigest(snapshotV2);

    // Valid canary promotion
    expect(
      canPromoteRelease({
        status: "draft",
        evalPassed: true,
        evalDigest: digest,
        bundleDigest: digest,
        targetStatus: "canary",
        rolloutPercent: 10,
      }),
    ).toEqual({ allowed: true });

    // Valid live promotion
    expect(
      canPromoteRelease({
        status: "canary",
        evalPassed: true,
        evalDigest: digest,
        bundleDigest: digest,
        targetStatus: "live",
        rolloutPercent: 100,
      }),
    ).toEqual({ allowed: true });

    // Denied when eval failed
    const failedEval = canPromoteRelease({
      status: "draft",
      evalPassed: false,
      evalDigest: digest,
      bundleDigest: digest,
      targetStatus: "live",
    });
    expect(failedEval.allowed).toBe(false);
    if (!failedEval.allowed) {
      expect(failedEval.reasons).toContain("eval_not_passed");
    }

    // Denied when eval digest is stale / mismatched
    const staleDigest = canPromoteRelease({
      status: "draft",
      evalPassed: true,
      evalDigest: "0000000000000000",
      bundleDigest: digest,
      targetStatus: "canary",
      rolloutPercent: 25,
    });
    expect(staleDigest.allowed).toBe(false);
    if (!staleDigest.allowed) {
      expect(staleDigest.reasons).toContain("eval_digest_mismatch");
    }

    // Denied when canary rolloutPercent is 0 or > 100, or archived
    const badCanary = canPromoteRelease({
      status: "archived",
      evalPassed: true,
      evalDigest: digest,
      bundleDigest: digest,
      targetStatus: "canary",
      rolloutPercent: 0,
    });
    expect(badCanary.allowed).toBe(false);
    if (!badCanary.allowed) {
      expect(badCanary.reasons).toContain("cannot_promote_archived_release");
      expect(badCanary.reasons).toContain("invalid_canary_rollout_percent");
    }
  });
});
