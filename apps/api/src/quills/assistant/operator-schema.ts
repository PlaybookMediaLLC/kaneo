// Zod schemas, domain diff allowlists, pure analytics synthesis, and authorization guards for Operator.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { ensureTypeId, type TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema as idOf } from "@kaneo/ids/zod";
import * as opAi from "@quills/ai/operator";
import { HTTPException } from "hono/http-exception";
import * as opDb from "../../database/quills/schema/operator";
import {
  nullableResponseTimestamp as nts,
  responseTimestamp as ts,
  z,
} from "../../openapi";
export const MAX_OPERATOR_WINDOW_DAYS = 90;
export const MAX_OPERATOR_LIST_LIMIT = 50;
export const MAX_OPERATOR_MESSAGES = 100;
const [S, N, B] = [z.string(), z.number(), z.boolean()];
const [I, nStr] = [N.int(), S.nullable()];
const str = (n: number) => S.trim().min(1).max(n);
const optStr = (n: number) => S.trim().max(n).optional();
const slugRe = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const bounded = (max: number, def: number) =>
  z.coerce.number().int().min(1).max(max).default(def);
const fail = (status: 400 | 403, message: string): never => {
  throw new HTTPException(status, { message });
};
const nonEmpty = (v: Record<string, unknown>) =>
  Object.values(v).some((e) => e !== undefined);
const patchOf = <T extends z.ZodRawShape>(s: z.ZodObject<T>) =>
  s.partial().strict().refine(nonEmpty, "Empty patch");
const listOf = <T extends z.ZodType>(t: T) => z.object({ items: z.array(t) });
const tgt = opAi.operatorProposalTargetSchema;
const act = opAi.operatorProposalActionSchema;
const pCat = z.enum(["spike", "failed_qa", "knowledge_gap", "pending_signal"]);
export const threadParamsSchema = z.object({ threadId: idOf("op_thr") });
export const proposalParamsSchema = z.object({ proposalId: idOf("op_prp") });
const evKind = z.enum([
  "qa_evaluation",
  "feedback_signal",
  "knowledge_suggestion",
  "spike",
  "conversation",
  "kb_article",
  "agent_skill",
  "assistant_guidance",
]);
export const operatorEvidenceRefSchema = z.object({
  kind: evKind,
  id: str(120),
  label: str(240),
  detail: optStr(500),
});
export type OperatorEvidenceRef = z.infer<typeof operatorEvidenceRefSchema>;
const assign = z.object({ agent: B, copilot: B });
const diffVal = z.union([
  S.max(10_000),
  N.min(-1_000_000).max(1_000_000),
  B,
  z.null(),
  z.array(str(120)).max(50),
  assign,
]);
const diffLen = (o: Record<string, unknown>) =>
  Object.keys(o).length >= 1 && Object.keys(o).length <= 24;
export const proposalDiffAfterInputSchema = z
  .record(str(64), diffVal)
  .refine(diffLen, "Provide 1 to 24 fields");
const kbC = z
  .object({
    title: str(200),
    content: str(10_000),
    description: S.trim().max(300).nullable().optional(),
    slug: str(200).regex(slugRe).optional(),
    categoryId: idOf("kb_category").optional(),
    published: B.optional(),
  })
  .strict();
const skC = z
  .object({
    name: str(80),
    whenToUse: str(240),
    instructions: str(8000),
    assignments: assign.optional(),
    allowedTools: z.array(str(100)).max(50).optional(),
    enabled: B.optional(),
  })
  .strict();
const gdC = z
  .object({
    name: str(80),
    appliesWhen: str(500).nullable().optional(),
    instruction: str(1000),
    agent: z.enum(["agent", "copilot"]).optional(),
    enabled: B.optional(),
  })
  .strict();
const disPub = z
  .object({ published: z.literal(false).default(false) })
  .strict();
const disEn = z.object({ enabled: z.literal(false).default(false) }).strict();
export const proposalDiffSchemas = {
  kb_article: {
    create: kbC,
    update: patchOf(kbC.omit({ slug: true, categoryId: true })),
    disable: disPub,
  },
  agent_skill: { create: skC, update: patchOf(skC), disable: disEn },
  assistant_guidance: { create: gdC, update: patchOf(gdC), disable: disEn },
} as const;
type TType = opDb.OperatorProposalTargetType;
type AType = opDb.OperatorProposalAction;
type Diff = Record<string, unknown>;

/** Validates diffAfter against strict target/action domain schemas (never spreads raw JSONB). */
export function validateProposalDiffAfter(
  targetType: TType,
  action: AType,
  raw: Diff,
): Diff {
  const res = proposalDiffSchemas[targetType][action].safeParse(raw);
  if (res.success) return res.data as Diff;
  return fail(
    400,
    `Invalid diffAfter for ${targetType} ${action}: ${res.error.issues[0]?.message ?? "invalid"}`,
  );
}
/** Validates a proposal targetId against its expected TypeID prefix. */
export function parseTargetId<
  P extends "article" | "skill" | "assistant_guidance",
>(raw: string, prefix: P): TypeId<P> {
  try {
    return ensureTypeId(raw, prefix);
  } catch {
    return fail(400, `Invalid ${prefix} targetId`);
  }
}
/** Enforces target-specific authorization before applying a human-approved Operator proposal. */
export function enforceProposalApplyPermission(
  p: { targetType: TType; action: AType },
  actions: ReadonlySet<string>,
): void {
  if (p.targetType !== "kb_article") {
    if (!actions.has("manage_settings"))
      fail(
        403,
        "Applying skill or guidance proposals requires manage_settings",
      );
    return;
  }
  const need = p.action === "create" ? "create" : "update";
  if (!actions.has(need))
    fail(403, `Applying a KB article ${p.action} proposal requires ${need}`);
}
const evS = operatorEvidenceRefSchema;
const evRespS = z.object({
  kind: evKind,
  id: S,
  label: S,
  detail: S.optional(),
});
export const proposalDiffObjectSchema = z
  .object({
    title: S,
    content: S,
    description: nStr,
    slug: S,
    categoryId: S,
    published: B,
    name: S,
    whenToUse: S,
    instructions: S,
    assignments: assign,
    allowedTools: z.array(S),
    enabled: B,
    appliesWhen: nStr,
    instruction: S,
    agent: z.enum(["agent", "copilot"]),
  })
  .partial();
export type ProposalDiffObject = z.infer<typeof proposalDiffObjectSchema>;

export function parseEvidenceList(
  raw: readonly Record<string, unknown>[],
): OperatorEvidenceRef[] {
  const items: OperatorEvidenceRef[] = [];
  for (const item of raw) {
    const parsed = evRespS.safeParse(item);
    if (parsed.success) items.push(parsed.data);
  }
  return items;
}

export function formatOperatorMessage<
  T extends { evidence: Record<string, unknown>[] },
>(row: T) {
  return { ...row, evidence: parseEvidenceList(row.evidence) };
}

export function formatOperatorProposal<
  T extends {
    diffBefore: Record<string, unknown> | null;
    diffAfter: Record<string, unknown>;
    evidenceRefs: Record<string, unknown>[];
  },
>(row: T) {
  return {
    ...row,
    diffBefore: row.diffBefore
      ? proposalDiffObjectSchema.parse(row.diffBefore)
      : null,
    diffAfter: proposalDiffObjectSchema.parse(row.diffAfter),
    evidenceRefs: parseEvidenceList(row.evidenceRefs),
    diff: opAi.buildProposalDiff(row.diffBefore, row.diffAfter),
  };
}

type AppliedTargetEventType =
  | `help_center.article_${"created" | "updated" | "unpublished"}`
  | `assistant_${"skill" | "guidance"}.${"created" | "updated"}`;
type AppliedTargetEntityType =
  | "article"
  | "assistant_skill"
  | "assistant_guidance";
export type AppliedTargetOutcome = {
  targetId: string;
  entityType: AppliedTargetEntityType;
  eventType: AppliedTargetEventType;
};

export function appliedTargetEvent(
  res: { targetType: TType; action: AType; targetId: string | null },
  raw: unknown,
): AppliedTargetOutcome {
  const ev = (raw as { _ev?: AppliedTargetOutcome } | null)?._ev;
  if (ev) return ev;
  const targetId = res.targetId ?? "";
  if (res.targetType === "kb_article") {
    const eventType: AppliedTargetEventType =
      res.action === "create"
        ? "help_center.article_created"
        : res.action === "disable"
          ? "help_center.article_unpublished"
          : "help_center.article_updated";
    return { targetId, entityType: "article", eventType };
  }
  const entityType: AppliedTargetEntityType =
    res.targetType === "agent_skill" ? "assistant_skill" : "assistant_guidance";
  const verb = res.action === "create" ? "created" : "updated";
  return { targetId, entityType, eventType: `${entityType}.${verb}` };
}
export const overviewQuerySchema = z.object({ days: bounded(90, 14) });
export const listThreadsQuerySchema = z.object({ limit: bounded(50, 30) });
export const createThreadBodySchema = z.object({
  title: str(160).optional(),
  initialQuestion: str(4000).optional(),
});
export const postMessageBodySchema = z.object({ content: str(4000) });
export const listProposalsQuerySchema = z.object({
  status: z.enum(opDb.OPERATOR_PROPOSAL_STATUSES).optional(),
  targetType: tgt.optional(),
  limit: bounded(50, 50),
});
export const createProposalBodySchema = z.object({
  threadId: idOf("op_thr").optional(),
  targetType: tgt,
  targetId: str(120).optional(),
  action: act,
  title: str(200),
  rationale: str(2000),
  diffAfter: proposalDiffAfterInputSchema,
  evidenceRefs: z.array(evS).max(20).optional().default([]),
});
export const reviewProposalBodySchema = z.object({ reviewNote: optStr(1000) });
const metricsFields = {
  conversations: I,
  aiInvolvements: I,
  escalations: I,
  escalationRate: N,
  averageQaScore: N.nullable(),
};
const prioS = z.object({
  id: S,
  category: pCat,
  severity: opAi.operatorSpikeSeveritySchema,
  score: N,
  title: S,
  suggestedTarget: tgt,
  suggestedAction: act,
  evidenceCount: I,
  summary: S,
});
export const operatorOverviewResponseSchema = z.object({
  windowDays: I,
  summary: z.object({
    ...metricsFields,
    flaggedQaCount: I,
    failedQaCount: I,
    pendingFeedbackSignals: I,
    pendingKnowledgeSuggestions: I,
    pendingProposals: I,
  }),
  buckets: z.array(z.object({ date: S, ...metricsFields })),
  spikes: z.array(opAi.operatorSpikeAlertSchema),
  priorities: z.array(prioS),
});
export type OperationalOverview = z.infer<
  typeof operatorOverviewResponseSchema
>;
const stamps = { createdAt: ts, updatedAt: ts };
const thr = z.object({
  id: S,
  title: S,
  source: z.enum(opDb.OPERATOR_THREAD_SOURCES),
  externalChannelRef: nStr,
  createdByPrincipalId: nStr,
  lastMessageAt: ts,
  ...stamps,
});
const msg = z.object({
  id: S,
  threadId: S,
  role: z.enum(opDb.OPERATOR_MESSAGE_ROLES),
  content: S,
  evidence: z.array(evRespS),
  authorPrincipalId: nStr,
  createdAt: ts,
});
const propCore = {
  targetType: tgt,
  action: act,
  title: S,
  rationale: S,
  diffAfter: proposalDiffObjectSchema,
};
const spS = z.object({ ...propCore, evidenceRefs: z.array(evRespS) });
export type SuggestedProposal = z.infer<typeof spS>;
export const operatorProposalSchema = z.object({
  id: S,
  threadId: nStr,
  targetId: nStr,
  ...propCore,
  diffBefore: proposalDiffObjectSchema.nullable(),
  diff: opAi.operatorProposalDiffSchema,
  evidenceRefs: z.array(evRespS),
  status: z.enum(opDb.OPERATOR_PROPOSAL_STATUSES),
  proposedByPrincipalId: nStr,
  reviewedByPrincipalId: nStr,
  reviewNote: nStr,
  reviewedAt: nts,
  ...stamps,
});
const [msgs, spOpt] = [z.array(msg), spS.nullable()];
export const threadListResponseSchema = listOf(thr);
export const proposalListResponseSchema = listOf(operatorProposalSchema);
export const threadCreateResponseSchema = z.object({
  thread: thr,
  messages: msgs,
  suggestedProposal: spOpt,
});
export const threadDetailResponseSchema = z.object({
  thread: thr,
  messages: msgs,
  proposals: z.array(operatorProposalSchema),
});
export const messageExchangeResponseSchema = z.object({
  userMessage: msg,
  operatorMessage: msg,
  suggestedProposal: spOpt,
});
export {
  buildOperationalOverview,
  detectSuggestedProposal,
  type RawOperationalMetrics,
} from "./operator-analytics";
