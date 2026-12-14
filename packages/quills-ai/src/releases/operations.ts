import {
  canonicalJsonStringify,
  computeConfigSnapshotDigest,
  hashRolloutBucket,
} from "./hashing.js";
import {
  releaseConfigSnapshotSchema,
  type CanPromoteReleaseInput,
  type ReleaseBundleSelection,
  type ReleaseConfigSnapshotInput,
  type ReleasePromotionDecision,
  type ReleaseSectionDiff,
  type ReleaseSnapshotDiff,
} from "./schemas.js";

/**
 * Deterministically routes a conversation to either the active canary bundle or the live bundle.
 */
export function selectActiveReleaseBundle<
  T extends { rolloutPercent: number },
>(params: {
  live: T | null | undefined;
  canary: T | null | undefined;
  workspaceId: string;
  conversationId: string;
}): ReleaseBundleSelection<T> | null {
  const { live, canary, workspaceId, conversationId } = params;
  const bucket = hashRolloutBucket(workspaceId, conversationId);

  if (canary && canary.rolloutPercent > 0 && bucket < canary.rolloutPercent) {
    return { bundle: canary, cohort: "canary", bucket };
  }
  if (live) {
    return { bundle: live, cohort: "live", bucket };
  }
  return null;
}

const CHANNEL_DISPLAY_LABELS: Record<string, string> = {
  messenger: "Messenger",
  email: "Email",
  widget: "Support widget",
  voice: "Voice AI",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  facebook_messenger: "Facebook Messenger",
  discord: "Discord",
  sms: "SMS",
  slack: "Slack",
  github: "GitHub",
};

function humanizeKey(key: string): string {
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();
  if (!spaced) return key;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function channelLabel(key: string): string {
  return CHANNEL_DISPLAY_LABELS[key] ?? humanizeKey(key);
}

function diffKeyedRecords<T>(
  before: Record<string, T>,
  after: Record<string, T>,
  labelOf: (key: string, beforeItem?: T, afterItem?: T) => string,
): ReleaseSectionDiff {
  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];
  const labels: Record<string, string> = {};

  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const key of [...keys].sort()) {
    const hasBefore = Object.prototype.hasOwnProperty.call(before, key);
    const hasAfter = Object.prototype.hasOwnProperty.call(after, key);
    if (!hasBefore && hasAfter) {
      added.push(key);
      labels[key] = labelOf(key, undefined, after[key]);
    } else if (hasBefore && !hasAfter) {
      removed.push(key);
      labels[key] = labelOf(key, before[key], undefined);
    } else if (
      canonicalJsonStringify(before[key]) !== canonicalJsonStringify(after[key])
    ) {
      changed.push(key);
      labels[key] = labelOf(key, before[key], after[key]);
    }
  }
  return { added, removed, changed, labels };
}

function indexByKey<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
): Record<string, T> {
  const record: Record<string, T> = {};
  for (const item of items) {
    record[keyOf(item)] = item;
  }
  return record;
}

function sectionHasChanges(section: ReleaseSectionDiff): boolean {
  return (
    section.added.length > 0 ||
    section.removed.length > 0 ||
    section.changed.length > 0
  );
}

/**
 * Computes a structured summary of added, removed, and changed items across two config snapshots.
 */
export function diffReleaseSnapshots(
  beforeInput: ReleaseConfigSnapshotInput,
  afterInput: ReleaseConfigSnapshotInput,
): ReleaseSnapshotDiff {
  const before = releaseConfigSnapshotSchema.parse(beforeInput);
  const after = releaseConfigSnapshotSchema.parse(afterInput);

  const skills = diffKeyedRecords(
    indexByKey(before.skills, (item) => item.id),
    indexByKey(after.skills, (item) => item.id),
    (key, beforeItem, afterItem) => afterItem?.name ?? beforeItem?.name ?? key,
  );
  const guidanceRules = diffKeyedRecords(
    indexByKey(before.guidanceRules, (item) => item.id),
    indexByKey(after.guidanceRules, (item) => item.id),
    (key, beforeItem, afterItem) =>
      afterItem?.title ?? beforeItem?.title ?? key,
  );
  const declineTopics = diffKeyedRecords(
    indexByKey(before.declineTopics, (item) => item.slug),
    indexByKey(after.declineTopics, (item) => item.slug),
    (key, beforeItem, afterItem) =>
      afterItem?.label ?? beforeItem?.label ?? key,
  );
  const channelConfigs = diffKeyedRecords(
    before.channelConfigs,
    after.channelConfigs,
    (key) => channelLabel(key),
  );
  const assistantSettings = diffKeyedRecords(
    before.assistantSettings,
    after.assistantSettings,
    (key) => humanizeKey(key),
  );

  const hasChanges =
    sectionHasChanges(skills) ||
    sectionHasChanges(guidanceRules) ||
    sectionHasChanges(declineTopics) ||
    sectionHasChanges(channelConfigs) ||
    sectionHasChanges(assistantSettings) ||
    before.schemaVersion !== after.schemaVersion;

  return {
    skills,
    guidanceRules,
    declineTopics,
    channelConfigs,
    assistantSettings,
    hasChanges,
    beforeDigest: computeConfigSnapshotDigest(before),
    afterDigest: computeConfigSnapshotDigest(after),
  };
}

function validateRolloutPercent(
  targetStatus: CanPromoteReleaseInput["targetStatus"],
  rolloutPercent: number | undefined,
): string | null {
  if (targetStatus === "canary") {
    const valid =
      typeof rolloutPercent === "number" &&
      Number.isInteger(rolloutPercent) &&
      rolloutPercent >= 1 &&
      rolloutPercent <= 100;
    return valid ? null : "invalid_canary_rollout_percent";
  }
  if (
    targetStatus === "live" &&
    rolloutPercent !== undefined &&
    rolloutPercent !== 100
  ) {
    return "live_rollout_must_be_100";
  }
  return null;
}

/**
 * Enforces mandatory eval-gate and lifecycle invariants before promoting a release bundle.
 * Promotion to "canary" or "live" MUST fail if `!evalPassed || evalDigest !== bundleDigest`.
 */
export function canPromoteRelease(
  input: CanPromoteReleaseInput,
): ReleasePromotionDecision {
  const reasons: string[] = [];

  if (input.targetStatus !== "canary" && input.targetStatus !== "live") {
    reasons.push("invalid_target_status");
  }
  if (input.status === "archived") {
    reasons.push("cannot_promote_archived_release");
  }
  if (input.status === "live") {
    reasons.push("release_already_live");
  }

  if (!input.evalPassed) {
    reasons.push("eval_not_passed");
  }
  if (
    !input.evalDigest ||
    !input.bundleDigest ||
    input.evalDigest !== input.bundleDigest
  ) {
    reasons.push("eval_digest_mismatch");
  }

  const rolloutError = validateRolloutPercent(
    input.targetStatus,
    input.rolloutPercent,
  );
  if (rolloutError) {
    reasons.push(rolloutError);
  }

  if (reasons.length > 0) {
    return { allowed: false, reasons };
  }
  return { allowed: true };
}
