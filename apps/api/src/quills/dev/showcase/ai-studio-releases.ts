import { createId } from "@kaneo/ids";
import {
  computeConfigSnapshotDigest,
  type ReleaseConfigSnapshot,
} from "@quills/ai/releases";
import type { Database, QuillsActor } from "../../../database/quills/client";
import {
  type agentDeclineTopics,
  aiEvalRuns,
} from "../../../database/quills/schema/agent-guardrails";
import { assistantReleaseBundles } from "../../../database/quills/schema/assistant-releases";
import { runDeterministicPolicyEval } from "../../assistant/guardrails";
import { loadWorkspaceReleaseSnapshot } from "../../assistant/releases-ops";
import { digest } from "../../framework/signed";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

type DeclineTopicRow = typeof agentDeclineTopics.$inferSelect;
type EvalRunId = typeof aiEvalRuns.$inferSelect.id;

interface ReleaseSeedData {
  v1: ReleaseConfigSnapshot;
  v2: ReleaseConfigSnapshot;
  v3: ReleaseConfigSnapshot;
  digestV1: string;
  digestV2: string;
  digestV3: string;
  evalV1Id: EvalRunId;
  evalV2Id: EvalRunId;
  evalCurrentId: EvalRunId;
}

function buildVersionSnapshots(current: ReleaseConfigSnapshot) {
  const v1Channels = Object.fromEntries(
    Object.entries(current.channelConfigs).map(([channel, cfg]) => [
      channel,
      ["widget", "messenger", "email"].includes(channel)
        ? cfg
        : { mode: "draft", confidenceThreshold: 0.85 },
    ]),
  );
  const v2Channels = Object.fromEntries(
    Object.entries(current.channelConfigs).map(([channel, cfg]) => [
      channel,
      ["widget", "messenger", "email", "whatsapp", "discord"].includes(channel)
        ? cfg
        : { mode: "draft", confidenceThreshold: 0.85 },
    ]),
  );
  const v1: ReleaseConfigSnapshot = {
    ...current,
    channelConfigs: v1Channels,
    skills: current.skills.slice(0, 3),
    guidanceRules: current.guidanceRules.slice(0, 5),
    declineTopics: current.declineTopics.slice(0, 5),
  };
  const v2: ReleaseConfigSnapshot = {
    ...current,
    channelConfigs: v2Channels,
    skills: current.skills,
    guidanceRules: current.guidanceRules.slice(0, 7),
    declineTopics: current.declineTopics.slice(0, 7),
  };
  return {
    v1,
    v2,
    v3: current,
    digestV1: computeConfigSnapshotDigest(v1),
    digestV2: computeConfigSnapshotDigest(v2),
    digestV3: computeConfigSnapshotDigest(current),
    evalV1Id: createId("ai_eval_run"),
    evalV2Id: createId("ai_eval_run"),
    evalCurrentId: createId("ai_eval_run"),
  };
}

function buildEvalRows(
  data: ReleaseSeedData,
  declineTopics: DeclineTopicRow[],
  nowMs: number,
): Array<typeof aiEvalRuns.$inferInsert> {
  const topicDigest = digest(
    JSON.stringify(
      declineTopics
        .map((t) => [t.slug, t.policy, t.enabled, t.examples])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    ),
  );
  const evalV1 = runDeterministicPolicyEval(data.v1.declineTopics);
  const evalV2 = runDeterministicPolicyEval(data.v2.declineTopics);
  const evalCurrent = runDeterministicPolicyEval(
    declineTopics.map((t) => ({
      slug: t.slug,
      label: t.label,
      policy: t.policy,
      examples: t.examples,
      enabled: t.enabled,
    })),
  );
  return [
    {
      id: data.evalV1Id,
      channel: "all",
      model: "deterministic-replay",
      promptHash: data.digestV1,
      ...evalV1,
      createdAt: new Date(nowMs - 5 * DAY_MS),
    },
    {
      id: data.evalV2Id,
      channel: "all",
      model: "deterministic-replay",
      promptHash: data.digestV2,
      ...evalV2,
      createdAt: new Date(nowMs - 1 * DAY_MS),
    },
    {
      id: data.evalCurrentId,
      channel: "all",
      model: "deterministic-replay",
      promptHash: topicDigest,
      ...evalCurrent,
      createdAt: new Date(nowMs - 2 * HOUR_MS),
    },
  ];
}

type ReleaseBundleInsert = typeof assistantReleaseBundles.$inferInsert;

const RELEASE_SPECS = [
  {
    version: 1,
    name: "v1.0.0 — Core Support Launch",
    notes:
      "Baseline production release with Help Center grounding, verbatim refund guardrails, and auto-reply across Widget, Messenger, and Email.",
    status: "live" as const,
    rolloutPercent: 100,
    ageMs: 5 * DAY_MS,
    published: true,
  },
  {
    version: 2,
    name: "v1.1.0 — Omnichannel & Billing MCP",
    notes:
      "Adds Enterprise Security & API Webhook skills, promotes WhatsApp and Discord to auto mode, and tightens escalation thresholds.",
    status: "canary" as const,
    rolloutPercent: 10,
    ageMs: 1 * DAY_MS,
    published: true,
  },
  {
    version: 3,
    name: "v1.2.0-rc1 — Custom SLA & Copilot Guidance",
    notes:
      "Draft candidate adding custom SLA quote-only guardrails and copilot feedback-linking guidance prior to full evaluation.",
    status: "draft" as const,
    rolloutPercent: 0,
    ageMs: 3 * HOUR_MS,
    published: false,
  },
] as const;

function buildReleaseRows(
  data: ReleaseSeedData,
  actor: QuillsActor,
  linkEvals: boolean,
  nowMs: number,
): ReleaseBundleInsert[] {
  const ids = RELEASE_SPECS.map(() => createId("assistant_release"));
  const snapshots = [data.v1, data.v2, data.v3] as const;
  const digests = [data.digestV1, data.digestV2, data.digestV3] as const;
  const evalIds = [
    linkEvals ? data.evalV1Id : null,
    linkEvals ? data.evalV2Id : null,
    null,
  ] as const;

  return RELEASE_SPECS.map((spec, index) => {
    const timestamp = new Date(nowMs - spec.ageMs);
    return {
      id: ids[index]!,
      version: spec.version,
      name: spec.name,
      notes: spec.notes,
      status: spec.status,
      rolloutPercent: spec.rolloutPercent,
      snapshotDigest: digests[index]!,
      configSnapshot: snapshots[index]! as unknown as Record<string, unknown>,
      evalRunId: evalIds[index] ?? null,
      parentReleaseId: index > 0 ? ids[index - 1]! : null,
      createdByPrincipalId: actor.principalId,
      publishedByPrincipalId: spec.published ? actor.principalId : null,
      publishedAt: spec.published ? timestamp : null,
      createdAt: timestamp,
    };
  });
}

export async function seedEvalsAndReleases(
  db: Database,
  actor: QuillsActor,
  declineTopics: DeclineTopicRow[],
  nowMs: number,
) {
  const existingReleases = await db.$count(assistantReleaseBundles);
  const existingEvals = await db.$count(aiEvalRuns);
  if (existingReleases > 0 && existingEvals > 0) {
    return { evalRuns: 0, releases: 0 };
  }

  const currentSnapshot = await loadWorkspaceReleaseSnapshot(db);
  const data = buildVersionSnapshots(currentSnapshot);
  let evalRuns = 0;
  let releases = 0;

  if (existingEvals === 0) {
    const evalRows = buildEvalRows(data, declineTopics, nowMs);
    await db.insert(aiEvalRuns).values(evalRows);
    evalRuns = evalRows.length;
  }
  if (existingReleases === 0) {
    const releaseRows = buildReleaseRows(
      data,
      actor,
      existingEvals === 0,
      nowMs,
    );
    await db.insert(assistantReleaseBundles).values(releaseRows);
    releases = releaseRows.length;
  }

  return { evalRuns, releases };
}
