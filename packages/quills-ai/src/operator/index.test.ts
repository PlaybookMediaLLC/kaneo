import { describe, expect, it } from "vite-plus/test";
import {
  buildProposalDiff,
  detectOperationalSpikes,
  operatorProposalActionSchema,
  operatorProposalDiffSchema,
  operatorProposalTargetSchema,
  operatorSpikeAlertSchema,
  rankOperationalPriorities,
  type OperatorTimeBucket,
} from "./index.js";

describe("@quills/ai/operator", () => {
  it("validates operator target, action, spike alert, and diff schemas", () => {
    expect(operatorProposalTargetSchema.safeParse("kb_article").success).toBe(
      true,
    );
    expect(
      operatorProposalTargetSchema.safeParse("assistant_guidance").success,
    ).toBe(true);
    expect(operatorProposalTargetSchema.safeParse("invalid").success).toBe(
      false,
    );
    expect(operatorProposalActionSchema.safeParse("disable").success).toBe(
      true,
    );
    expect(
      operatorProposalDiffSchema.safeParse({
        entries: [{ field: "title", before: "A", after: "B", changed: true }],
        changedFields: ["title"],
        hasChanges: true,
      }).success,
    ).toBe(true);
  });

  it("returns no alerts on a quiet baseline or insufficient history and avoids zero-division NaN/Infinity", () => {
    expect(detectOperationalSpikes([])).toEqual([]);
    expect(
      detectOperationalSpikes([{ label: "2026-01-01", volume: 10 }]),
    ).toEqual([]);

    const quiet: OperatorTimeBucket[] = [
      { label: "d1", volume: 20, escalations: 2, averageQaScore: 88 },
      { label: "d2", volume: 22, escalations: 2, averageQaScore: 87 },
      { label: "d3", volume: 19, escalations: 2, averageQaScore: 89 },
      { label: "d4", volume: 21, escalations: 2, averageQaScore: 88 },
    ];
    expect(detectOperationalSpikes(quiet)).toEqual([]);

    // Zero-volume baseline -> small noise (0 -> 2) stays silent; large jump (0 -> 25) alerts without NaN/Infinity
    const zeroBaselineSmall: OperatorTimeBucket[] = [
      { label: "h1", volume: 0, escalations: 0 },
      { label: "h2", volume: 0, escalations: 0 },
      { label: "h3", volume: 2, escalations: 0 },
    ];
    expect(detectOperationalSpikes(zeroBaselineSmall)).toEqual([]);

    const zeroBaselineJump: OperatorTimeBucket[] = [
      { label: "h1", volume: 0, escalations: 0 },
      { label: "h2", volume: 0, escalations: 0 },
      { label: "h3", volume: 25, escalations: 0 },
    ];
    const alerts = detectOperationalSpikes(zeroBaselineJump);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.metric).toBe("volume");
    expect(alerts[0]?.zScore).toBeNull();
    expect(alerts[0]?.ratio).toBeNull();
    expect(operatorSpikeAlertSchema.safeParse(alerts[0]).success).toBe(true);

    // Busy workspace with tiny +6 noise (mean=1000, stdDev~15.8, ratio=1.006, z=0.38) must NOT alert.
    const busyWorkspaceNoise: OperatorTimeBucket[] = [
      { label: "d1", volume: 980, escalations: 50, averageQaScore: 88 },
      { label: "d2", volume: 1020, escalations: 51, averageQaScore: 88 },
      { label: "d3", volume: 990, escalations: 49, averageQaScore: 88 },
      { label: "d4", volume: 1010, escalations: 50, averageQaScore: 88 },
      { label: "d5", volume: 1006, escalations: 50, averageQaScore: 88 },
    ];
    expect(detectOperationalSpikes(busyWorkspaceNoise)).toEqual([]);
  });

  it("detects volume spikes, escalation spikes, and QA score drops ranked by severity", () => {
    const buckets: OperatorTimeBucket[] = [
      { label: "d1", volume: 40, escalations: 4, averageQaScore: 90 },
      { label: "d2", volume: 42, escalations: 4, averageQaScore: 91 },
      { label: "d3", volume: 38, escalations: 3, averageQaScore: 89 },
      { label: "d4", volume: 41, escalations: 4, averageQaScore: 90 },
      { label: "d5", volume: 140, escalations: 60, averageQaScore: 62 },
    ];

    const alerts = detectOperationalSpikes(buckets);
    expect(alerts.map((a) => a.metric).sort()).toEqual([
      "escalation_rate",
      "qa_score_drop",
      "volume",
    ]);
    for (const alert of alerts) {
      expect(alert.severity).toBe("critical");
      expect(alert.bucketLabel).toBe("d5");
      expect(operatorSpikeAlertSchema.safeParse(alert).success).toBe(true);
    }
    const qaDrop = alerts.find((a) => a.metric === "qa_score_drop");
    expect(qaDrop?.delta).toBeLessThan(-20);
  });

  it("builds normalized field-level diffs for reviewable operator proposals", () => {
    const diff = buildProposalDiff(
      {
        title: "Refund policy",
        body: "Old text",
        tags: ["billing", "refunds"],
        meta: { b: 2, a: 1 },
      },
      {
        title: "Refund policy",
        body: "Updated 14-day refund policy",
        tags: ["billing", "refunds"],
        meta: { a: 1, b: 2 },
        published: true,
      },
    );

    expect(diff.hasChanges).toBe(true);
    expect(diff.changedFields).toEqual(["body", "published"]);
    expect(diff.entries.find((e) => e.field === "meta")?.changed).toBe(false);
    expect(diff.entries.find((e) => e.field === "body")).toEqual({
      field: "body",
      before: "Old text",
      after: "Updated 14-day refund policy",
      changed: true,
    });

    const createDiff = buildProposalDiff(null, { title: "New Skill" });
    expect(createDiff.hasChanges).toBe(true);
    expect(createDiff.changedFields).toEqual(["title"]);
  });

  it("ranks operational priorities with clear evidence counts", () => {
    const spikes = detectOperationalSpikes([
      { label: "d1", volume: 20, escalations: 2, averageQaScore: 90 },
      { label: "d2", volume: 21, escalations: 2, averageQaScore: 89 },
      { label: "d3", volume: 19, escalations: 2, averageQaScore: 91 },
      { label: "d4", volume: 85, escalations: 40, averageQaScore: 65 },
    ]);

    const ranked = rankOperationalPriorities({
      spikes,
      pendingSignals: 4,
      knowledgeGaps: ["gap-1", "gap-2", "gap-3", "gap-4"],
      failedQaCount: 6,
    });

    expect(ranked.length).toBeGreaterThanOrEqual(4);
    expect(ranked[0]?.severity).toBe("critical");
    // Scores must be sorted descending
    for (let i = 1; i < ranked.length; i += 1) {
      expect(ranked[i - 1]!.score).toBeGreaterThanOrEqual(ranked[i]!.score);
    }
    const gapItem = ranked.find((item) => item.category === "knowledge_gap");
    expect(gapItem?.evidenceCount).toBe(4);
    expect(gapItem?.suggestedTarget).toBe("kb_article");
    const qaItem = ranked.find((item) => item.category === "failed_qa");
    expect(qaItem?.evidenceCount).toBe(6);
    expect(qaItem?.suggestedTarget).toBe("assistant_guidance");
  });
});
