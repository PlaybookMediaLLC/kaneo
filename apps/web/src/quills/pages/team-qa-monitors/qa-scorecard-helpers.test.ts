import { describe, expect, it } from "vite-plus/test";
import {
  buildGradeSubmission,
  buildInitialGradeScores,
  createEmptyCriterion,
  initialScorecardDraft,
  normalizeCriteria,
} from "./qa-scorecard-helpers";
import type { QaScorecardItem } from "./qa-types";

const sampleScorecard: QaScorecardItem = {
  id: "sc_1",
  name: "Billing Quality",
  description: "Checks refunds",
  channels: ["email"],
  passThreshold: 80,
  autoGrade: true,
  enabled: true,
  createdByPrincipalId: null,
  criteria: [
    {
      id: "accuracy",
      name: "Accuracy",
      description: "Follows policy",
      weight: 50,
      passThreshold: 80,
      critical: true,
    },
  ],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("qa-scorecard-helpers", () => {
  it("builds initial draft for new and existing scorecards", () => {
    const empty = initialScorecardDraft(null);
    expect(empty.criteria).toHaveLength(1);
    expect(empty.passThreshold).toBe(75);

    const existing = initialScorecardDraft(sampleScorecard);
    expect(existing.name).toBe("Billing Quality");
    expect(existing.criteria[0]?.critical).toBe(true);
  });

  it("normalizes criteria and deduplicates generated IDs", () => {
    const normalized = normalizeCriteria([
      { ...createEmptyCriterion(1), name: "Tone" },
      { ...createEmptyCriterion(2), name: "Tone", critical: true },
    ]);
    expect(normalized.map((item) => item.id)).toEqual(["tone", "tone_2"]);
    expect(normalized[1]?.critical).toBe(true);
  });

  it("builds initial grade scores and submission payload", () => {
    const scores = buildInitialGradeScores(sampleScorecard);
    expect(scores.accuracy).toEqual({ score: 100, rationale: "" });

    const submission = buildGradeSubmission(
      sampleScorecard,
      " conv_1 ",
      "  Good handling ",
      { accuracy: { score: 65, rationale: "  Missed refund step " } },
    );
    expect(submission).toEqual({
      scorecardId: "sc_1",
      conversationId: "conv_1",
      summary: "Good handling",
      scores: [
        {
          criterionId: "accuracy",
          score: 65,
          passed: false,
          rationale: "Missed refund step",
        },
      ],
    });
  });
});
