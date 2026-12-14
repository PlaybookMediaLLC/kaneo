import { z } from "zod";
import { slugifyCriterionId } from "./qa-constants";
import type {
  CriterionDraft,
  GradeDraftMap,
  QaScorecardItem,
  ScorecardFormDraft,
  ScorecardFormValues,
} from "./qa-types";

export const gradeDialogSchema = z.object({
  scorecardId: z.string().min(1),
  conversationId: z.string().trim().min(1),
  summary: z.string().max(2000),
  drafts: z.record(
    z.string(),
    z.object({
      score: z.number().min(0).max(100),
      rationale: z.string().max(1000),
    }),
  ),
});

export type GradeDialogFormValues = z.infer<typeof gradeDialogSchema>;

export function createEmptyCriterion(seed: number): CriterionDraft {
  return {
    key: `crit_${seed}`,
    id: "",
    name: "",
    description: "",
    weight: 25,
    passThreshold: 75,
    critical: false,
  };
}

export function initialScorecardDraft(
  scorecard: QaScorecardItem | null,
): ScorecardFormDraft {
  if (!scorecard) {
    return {
      name: "",
      description: "",
      channels: [],
      passThreshold: 75,
      autoGrade: true,
      enabled: true,
      criteria: [createEmptyCriterion(1)],
    };
  }
  return {
    name: scorecard.name,
    description: scorecard.description ?? "",
    channels: [...scorecard.channels],
    passThreshold: scorecard.passThreshold,
    autoGrade: scorecard.autoGrade,
    enabled: scorecard.enabled,
    criteria:
      scorecard.criteria.length > 0
        ? scorecard.criteria.map((c, index) => ({
            key: `${c.id}-${index}`,
            id: c.id,
            name: c.name,
            description: c.description,
            weight: c.weight,
            passThreshold: c.passThreshold,
            critical: Boolean(c.critical),
          }))
        : [createEmptyCriterion(1)],
  };
}

export function normalizeCriteria(
  criteria: CriterionDraft[],
): ScorecardFormValues["criteria"] {
  const usedIds = new Set<string>();
  return criteria.map((c, index) => {
    const baseId = c.id.trim() || slugifyCriterionId(c.name, index);
    let uniqueId = baseId;
    let suffix = 2;
    while (usedIds.has(uniqueId)) {
      uniqueId = `${baseId.slice(0, 56)}_${suffix}`;
      suffix += 1;
    }
    usedIds.add(uniqueId);
    return {
      id: uniqueId,
      name: c.name.trim(),
      description: c.description.trim(),
      weight: c.weight,
      passThreshold: c.passThreshold,
      ...(c.critical ? { critical: true } : {}),
    };
  });
}

export function buildInitialGradeScores(
  scorecard: QaScorecardItem | undefined,
): GradeDraftMap {
  if (!scorecard) return {};
  return Object.fromEntries(
    scorecard.criteria.map((c) => [c.id, { score: 100, rationale: "" }]),
  );
}

export function buildGradeSubmission(
  scorecard: QaScorecardItem,
  conversationId: string,
  summary: string,
  drafts: GradeDraftMap,
) {
  return {
    scorecardId: scorecard.id,
    conversationId: conversationId.trim(),
    scores: scorecard.criteria.map((c) => {
      const entry = drafts[c.id] ?? { score: 100, rationale: "" };
      return {
        criterionId: c.id,
        score: entry.score,
        passed: entry.score >= c.passThreshold,
        rationale: entry.rationale.trim(),
      };
    }),
    summary: summary.trim() || null,
  };
}
