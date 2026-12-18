import { z } from "zod";

export const OPERATOR_PROPOSAL_TARGETS = [
  "kb_article",
  "agent_skill",
  "assistant_guidance",
] as const;
export const operatorProposalTargetSchema = z.enum(OPERATOR_PROPOSAL_TARGETS);
export type OperatorProposalTarget = z.infer<
  typeof operatorProposalTargetSchema
>;

export const OPERATOR_PROPOSAL_ACTIONS = [
  "create",
  "update",
  "disable",
] as const;
export const operatorProposalActionSchema = z.enum(OPERATOR_PROPOSAL_ACTIONS);
export type OperatorProposalAction = z.infer<
  typeof operatorProposalActionSchema
>;

export const OPERATOR_SPIKE_SEVERITIES = [
  "info",
  "warning",
  "critical",
] as const;
export const operatorSpikeSeveritySchema = z.enum(OPERATOR_SPIKE_SEVERITIES);
export type OperatorSpikeSeverity = z.infer<typeof operatorSpikeSeveritySchema>;

export const OPERATOR_SPIKE_METRICS = [
  "volume",
  "escalation_rate",
  "qa_score_drop",
] as const;
export const operatorSpikeMetricSchema = z.enum(OPERATOR_SPIKE_METRICS);
export type OperatorSpikeMetric = z.infer<typeof operatorSpikeMetricSchema>;

export const operatorSpikeAlertSchema = z.object({
  metric: operatorSpikeMetricSchema,
  severity: operatorSpikeSeveritySchema,
  currentValue: z.number(),
  baselineMean: z.number(),
  baselineStdDev: z.number(),
  delta: z.number(),
  zScore: z.number().nullable(),
  ratio: z.number().nullable(),
  bucketLabel: z.string(),
  summary: z.string(),
});
export type OperatorSpikeAlert = z.infer<typeof operatorSpikeAlertSchema>;

export const operatorProposalDiffEntrySchema = z.object({
  field: z.string().min(1),
  before: z.unknown(),
  after: z.unknown(),
  changed: z.boolean(),
});
export type OperatorProposalDiffEntry = z.infer<
  typeof operatorProposalDiffEntrySchema
>;

export const operatorProposalDiffSchema = z.object({
  entries: z.array(operatorProposalDiffEntrySchema),
  changedFields: z.array(z.string()),
  hasChanges: z.boolean(),
});
export type OperatorProposalDiff = z.infer<typeof operatorProposalDiffSchema>;

export const operatorTimeBucketSchema = z.object({
  label: z.string().min(1),
  volume: z.number().min(0),
  escalations: z.number().min(0).optional(),
  escalationRate: z.number().min(0).max(1).optional(),
  averageQaScore: z.number().min(0).max(100).optional(),
});
export type OperatorTimeBucket = z.infer<typeof operatorTimeBucketSchema>;

export type DetectOperationalSpikesOptions = {
  recentWindowSize?: number;
  minVolumeDelta?: number;
  minEscalationRateDelta?: number;
  minQaScoreDrop?: number;
};

export type RankOperationalPrioritiesInput = {
  spikes: readonly OperatorSpikeAlert[];
  pendingSignals: number | readonly unknown[];
  knowledgeGaps: number | readonly unknown[];
  failedQaCount: number;
};

export type OperatorPriorityItem = {
  id: string;
  category: "spike" | "failed_qa" | "knowledge_gap" | "pending_signal";
  severity: OperatorSpikeSeverity;
  score: number;
  title: string;
  suggestedTarget: OperatorProposalTarget;
  suggestedAction: OperatorProposalAction;
  evidenceCount: number;
  summary: string;
};
