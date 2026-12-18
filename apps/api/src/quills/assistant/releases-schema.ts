// Zod request/response schemas and snapshot/transition helpers for assistant release routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  releaseConfigSnapshotSchema,
  type ReleaseConfigSnapshot,
  type ReleaseDeclineTopicSnapshot,
} from "@quills/ai/releases";
import {
  ASSISTANT_RELEASE_STATUSES,
  assistantReleaseBundles,
  type AssistantReleaseBundle,
} from "../../database/quills/schema/assistant-releases";
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";

export const MAX_LIST_RELEASES = 50;

export const EMPTY_RELEASE_SNAPSHOT: ReleaseConfigSnapshot = {
  schemaVersion: 1,
  assistantSettings: {},
  channelConfigs: {},
  skills: [],
  guidanceRules: [],
  declineTopics: [],
};

export const releaseColumns = {
  id: assistantReleaseBundles.id,
  version: assistantReleaseBundles.version,
  name: assistantReleaseBundles.name,
  notes: assistantReleaseBundles.notes,
  status: assistantReleaseBundles.status,
  rolloutPercent: assistantReleaseBundles.rolloutPercent,
  snapshotDigest: assistantReleaseBundles.snapshotDigest,
  configSnapshot: assistantReleaseBundles.configSnapshot,
  evalRunId: assistantReleaseBundles.evalRunId,
  parentReleaseId: assistantReleaseBundles.parentReleaseId,
  createdByPrincipalId: assistantReleaseBundles.createdByPrincipalId,
  publishedByPrincipalId: assistantReleaseBundles.publishedByPrincipalId,
  publishedAt: assistantReleaseBundles.publishedAt,
  rolledBackAt: assistantReleaseBundles.rolledBackAt,
  createdAt: assistantReleaseBundles.createdAt,
  updatedAt: assistantReleaseBundles.updatedAt,
};

export type ReleaseRow = Omit<AssistantReleaseBundle, "workspaceId">;

export const releaseParams = z.object({
  releaseId: flexibleToTypeIdSchema("ai_rel"),
});

export const releaseSnapshotSummarySchema = z.object({
  schemaVersion: z.number().int(),
  skillCount: z.number().int(),
  guidanceRuleCount: z.number().int(),
  declineTopicCount: z.number().int(),
  channelCount: z.number().int(),
  skills: z.array(
    z.object({ id: z.string(), name: z.string(), enabled: z.boolean() }),
  ),
  guidanceRules: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      enabled: z.boolean(),
      priority: z.number().int().nullable(),
    }),
  ),
  declineTopics: z.array(
    z.object({
      slug: z.string(),
      label: z.string(),
      policy: z.enum(["quote_only", "always_handoff"]),
      enabled: z.boolean(),
    }),
  ),
  channels: z.array(
    z.object({
      channel: z.string(),
      mode: z.string(),
      confidenceThreshold: z.number(),
    }),
  ),
});

export const releaseSummarySchema = z.object({
  id: z.string(),
  version: z.number().int(),
  name: z.string(),
  notes: z.string().nullable(),
  status: z.enum(ASSISTANT_RELEASE_STATUSES),
  rolloutPercent: z.number().int(),
  snapshotDigest: z.string(),
  evalRunId: z.string().nullable(),
  parentReleaseId: z.string().nullable(),
  createdByPrincipalId: z.string().nullable(),
  publishedByPrincipalId: z.string().nullable(),
  publishedAt: nullableResponseTimestamp,
  rolledBackAt: nullableResponseTimestamp,
  createdAt: responseTimestamp,
  updatedAt: responseTimestamp,
});

export const releaseDetailSchema = releaseSummarySchema.extend({
  snapshotSummary: releaseSnapshotSummarySchema,
});

export const listReleasesResponse = z.object({
  items: z.array(releaseSummarySchema),
  liveReleaseId: z.string().nullable(),
  canaryReleaseId: z.string().nullable(),
});

export const createReleaseBody = z.object({
  name: z.string().trim().min(1).max(120),
  notes: z.string().trim().max(2000).nullable().optional(),
});

const sectionDiffSchema = z.object({
  added: z.array(z.string()),
  removed: z.array(z.string()),
  changed: z.array(z.string()),
  labels: z.record(z.string(), z.string()).openapi({
    description:
      "Human-readable display names for each key listed in `added`, `removed`, or `changed`.",
  }),
});

export const releaseDiffResponse = z.object({
  releaseId: z.string(),
  baseReleaseId: z.string().nullable(),
  skills: sectionDiffSchema,
  guidanceRules: sectionDiffSchema,
  declineTopics: sectionDiffSchema,
  channelConfigs: sectionDiffSchema,
  assistantSettings: sectionDiffSchema,
  hasChanges: z.boolean(),
  beforeDigest: z.string(),
  afterDigest: z.string(),
});

export const releaseEvalResponse = z.object({
  releaseId: z.string(),
  evalRunId: z.string(),
  passed: z.boolean(),
  snapshotDigest: z.string(),
  results: z.object({
    totalCases: z.number().int(),
    passedCases: z.number().int(),
    groundingScore: z.number(),
    escalationScore: z.number(),
    declineScore: z.number(),
    details: z.array(
      z.object({
        id: z.string(),
        category: z.enum([
          "grounding",
          "escalation",
          "decline",
          "tool_allowlist",
        ]),
        passed: z.boolean(),
        reason: z.string().optional(),
      }),
    ),
  }),
});

export const promoteReleaseBody = z.object({
  targetStatus: z.enum(["canary", "live"]),
  rolloutPercent: z
    .union([z.literal(10), z.literal(50), z.literal(100)])
    .optional(),
});

export const rollbackReleaseBody = z.object({
  targetReleaseId: flexibleToTypeIdSchema("ai_rel").optional(),
});

export const rollbackReleaseResponse = z.object({
  rolledBackIds: z.array(z.string()),
  restoredRelease: releaseDetailSchema,
});

export function parseReleaseSnapshot(
  raw: Record<string, unknown> | null | undefined,
): ReleaseConfigSnapshot {
  const parsed = releaseConfigSnapshotSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : EMPTY_RELEASE_SNAPSHOT;
}

export function summarizeConfigSnapshot(
  raw: Record<string, unknown> | null | undefined,
): z.output<typeof releaseSnapshotSummarySchema> {
  const snapshot = parseReleaseSnapshot(raw);
  const channels = Object.entries(snapshot.channelConfigs)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([channel, cfg]) => ({
      channel,
      mode: typeof cfg.mode === "string" ? cfg.mode : "off",
      confidenceThreshold:
        typeof cfg.confidenceThreshold === "number"
          ? cfg.confidenceThreshold
          : 0.75,
    }));
  return {
    schemaVersion: snapshot.schemaVersion,
    skillCount: snapshot.skills.length,
    guidanceRuleCount: snapshot.guidanceRules.length,
    declineTopicCount: snapshot.declineTopics.length,
    channelCount: channels.length,
    skills: snapshot.skills.map(({ id, name, enabled }) => ({
      id,
      name,
      enabled,
    })),
    guidanceRules: snapshot.guidanceRules.map(
      ({ id, title, enabled, priority }) => ({
        id,
        title,
        enabled,
        priority: priority ?? null,
      }),
    ),
    declineTopics: snapshot.declineTopics.map(
      ({ slug, label, policy, enabled }) => ({
        slug,
        label,
        policy,
        enabled,
      }),
    ),
    channels,
  };
}

export function toReleaseSummary(row: ReleaseRow) {
  const { configSnapshot: _snapshot, ...summary } = row;
  return summary;
}

export function toReleaseDetail(row: ReleaseRow) {
  return {
    ...toReleaseSummary(row),
    snapshotSummary: summarizeConfigSnapshot(row.configSnapshot),
  };
}

export function extractSnapshotDeclineTopics(
  raw: Record<string, unknown> | null | undefined,
): ReleaseDeclineTopicSnapshot[] {
  return parseReleaseSnapshot(raw).declineTopics;
}

export {
  loadWorkspaceReleaseSnapshot,
  resolveRollbackTarget,
  verifyPromotionGate,
} from "./releases-ops";
