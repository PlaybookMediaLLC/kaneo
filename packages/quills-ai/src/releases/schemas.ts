import { z } from "zod";

export const RELEASE_STATUSES = [
  "draft",
  "canary",
  "live",
  "rolled_back",
  "archived",
] as const;
export const releaseStatusSchema = z.enum(RELEASE_STATUSES);
export type ReleaseStatus = z.infer<typeof releaseStatusSchema>;

export const releaseSkillSnapshotSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  enabled: z.boolean().default(true),
  description: z.string().optional(),
  prompt: z.string().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});
export type ReleaseSkillSnapshot = z.infer<typeof releaseSkillSnapshotSchema>;

export const releaseGuidanceRuleSnapshotSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  instruction: z.string().min(1),
  enabled: z.boolean().default(true),
  priority: z.number().int().optional(),
});
export type ReleaseGuidanceRuleSnapshot = z.infer<
  typeof releaseGuidanceRuleSnapshotSchema
>;

export const releaseDeclineTopicSnapshotSchema = z.object({
  slug: z.string().min(1),
  label: z.string().min(1),
  policy: z.enum(["quote_only", "always_handoff"]),
  examples: z.array(z.string()).default([]),
  enabled: z.boolean().default(true),
});
export type ReleaseDeclineTopicSnapshot = z.infer<
  typeof releaseDeclineTopicSnapshotSchema
>;

export const releaseConfigSnapshotSchema = z.object({
  schemaVersion: z.number().int().min(1).default(1),
  assistantSettings: z.record(z.string(), z.unknown()).default({}),
  channelConfigs: z
    .record(z.string(), z.record(z.string(), z.unknown()))
    .default({}),
  skills: z.array(releaseSkillSnapshotSchema).default([]),
  guidanceRules: z.array(releaseGuidanceRuleSnapshotSchema).default([]),
  declineTopics: z.array(releaseDeclineTopicSnapshotSchema).default([]),
});
export type ReleaseConfigSnapshot = z.output<
  typeof releaseConfigSnapshotSchema
>;
export type ReleaseConfigSnapshotInput = z.input<
  typeof releaseConfigSnapshotSchema
>;

export const releaseBundleRefSchema = z.object({
  id: z.string().min(1),
  version: z.number().int().min(1),
  status: releaseStatusSchema,
  rolloutPercent: z.number().int().min(0).max(100),
  configDigest: z.string().min(1),
  name: z.string().optional(),
});
export type ReleaseBundleRef = z.infer<typeof releaseBundleRefSchema>;

export type ReleaseCohort = "canary" | "live";

export type ReleaseBundleSelection<T extends { rolloutPercent: number }> = {
  bundle: T;
  cohort: ReleaseCohort;
  bucket: number;
};

export type ReleaseSectionDiff = {
  added: string[];
  removed: string[];
  changed: string[];
  /** Human-readable display label for each key present in `added`, `removed`, or `changed`. */
  labels: Record<string, string>;
};

export type ReleaseSnapshotDiff = {
  skills: ReleaseSectionDiff;
  guidanceRules: ReleaseSectionDiff;
  declineTopics: ReleaseSectionDiff;
  channelConfigs: ReleaseSectionDiff;
  assistantSettings: ReleaseSectionDiff;
  hasChanges: boolean;
  beforeDigest: string;
  afterDigest: string;
};

export type CanPromoteReleaseInput = {
  status: ReleaseStatus;
  evalPassed: boolean;
  evalDigest: string | null | undefined;
  bundleDigest: string | null | undefined;
  targetStatus: ReleaseStatus;
  rolloutPercent?: number;
};

export type ReleasePromotionDecision =
  | { allowed: true }
  | { allowed: false; reasons: string[] };
