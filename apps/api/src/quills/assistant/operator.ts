import type { TypeId } from "@kaneo/ids";
import { buildProposalDiff } from "@quills/ai/operator";
import * as d from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  operatorMessages as mTbl,
  operatorProposals as pTbl,
  operatorThreads as tTbl,
} from "../../database/quills/schema/operator";
import { apiRouter, type BaseVariables } from "../../openapi";
import {
  defineQuillsRoute,
  type Database,
  type QuillsActor,
} from "../framework/define-route";
import * as s from "./operator-schema";
import * as tools from "./operator-tools";

export const { applyProposalTargetChange } = tools;

const { workspaceId: _tw, ...tCols } = d.getTableColumns(tTbl);
const { workspaceId: _mw, ...mCols } = d.getTableColumns(mTbl);
const { workspaceId: _pw, ...pCols } = d.getTableColumns(pTbl);
type PropRow = Omit<typeof pTbl.$inferSelect, "workspaceId">;
type AppliedRaw = ReturnType<typeof fmtProp> & {
  _ev: tools.AppliedTargetOutcome;
};
type PropEvent =
  | "operator_proposal.created"
  | "operator_proposal.applied"
  | "operator_proposal.rejected";

const fmtProp = (r: PropRow) => ({
  ...r,
  diff: buildProposalDiff(r.diffBefore, r.diffAfter),
});
const notFound = (name: string) =>
  new HTTPException(404, { message: `${name} not found` });
const propEv = (
  type: PropEvent,
  r: { id: string; targetType: string; action: string },
  targetId?: string,
) => ({
  type,
  entityType: "operator_proposal" as const,
  entityId: r.id,
  payload: {
    targetType: r.targetType,
    action: r.action,
    ...(targetId && { targetId }),
  },
});

async function assertThread(db: Database, id: TypeId<"op_thr">) {
  if (
    !(await db.select({ id: tTbl.id }).from(tTbl).where(d.eq(tTbl.id, id)))[0]
  )
    throw notFound("Operator thread");
}

async function lockPending(db: Database, id: TypeId<"op_prp">) {
  const [p] = await db
    .select(pCols)
    .from(pTbl)
    .where(d.eq(pTbl.id, id))
    .for("update");
  if (!p) throw notFound("Operator proposal");
  if (p.status !== "pending")
    throw new HTTPException(409, {
      message: `Proposal is already ${p.status}`,
    });
  return p;
}
async function appendExchange(
  db: Database,
  actor: QuillsActor,
  threadId: TypeId<"op_thr">,
  content: string,
) {
  const ans = await tools.answerOperatorQuestion(db, actor, {
    question: content,
    threadId,
  });
  const row = (
    role: "user" | "operator",
    text: string,
    evidence: Record<string, unknown>[],
    authorPrincipalId: TypeId<"principal"> | null,
  ) => ({ threadId, role, content: text, evidence, authorPrincipalId });
  const [u, o] = await db
    .insert(mTbl)
    .values([
      row("user", content, [], actor.principalId),
      row("operator", ans.reply, ans.evidence, null),
    ])
    .returning(mCols);
  return {
    userMessage: u!,
    operatorMessage: o!,
    suggestedProposal: ans.suggestedProposal,
  };
}
async function finishProposal(
  db: Database,
  actor: QuillsActor,
  id: TypeId<"op_prp">,
  opts: {
    status: "applied" | "rejected";
    reviewNote?: string;
    targetId?: string;
  },
) {
  const now = new Date();
  const set = {
    status: opts.status,
    ...(opts.targetId && { targetId: opts.targetId }),
    reviewedByPrincipalId: actor.principalId,
    reviewNote: opts.reviewNote ?? null,
    reviewedAt: now,
    updatedAt: now,
  };
  const [row] = await db
    .update(pTbl)
    .set(set)
    .where(d.eq(pTbl.id, id))
    .returning(pCols);
  return fmtProp(row!);
}
const reviewBase = {
  method: "post" as const,
  action: "update" as const,
  params: s.proposalParamsSchema,
  body: s.reviewProposalBodySchema,
  response: s.operatorProposalSchema,
};

const getOverview = defineQuillsRoute({
  method: "get",
  path: "/assistant/operator/overview",
  operationId: "getQuillsOperatorOverview",
  summary: "Get operational analytics, spikes, and priorities",
  action: "read",
  query: s.overviewQuerySchema,
  response: s.operatorOverviewResponseSchema,
  responseDescription: "Overview",
  handler: ({ db, query }) => tools.loadOperationalOverview(db, query.days),
});
const listThreads = defineQuillsRoute({
  method: "get",
  path: "/assistant/operator/threads",
  operationId: "listQuillsOperatorThreads",
  summary: "List Operator threads",
  action: "read",
  query: s.listThreadsQuerySchema,
  response: s.threadListResponseSchema,
  responseDescription: "Threads",
  handler: async ({ db, query }) => ({
    items: await db
      .select(tCols)
      .from(tTbl)
      .orderBy(d.desc(tTbl.lastMessageAt))
      .limit(query.limit),
  }),
});
const createThread = defineQuillsRoute({
  method: "post",
  path: "/assistant/operator/threads",
  operationId: "createQuillsOperatorThread",
  summary: "Create an Operator thread",
  action: "create",
  body: s.createThreadBodySchema,
  response: s.threadCreateResponseSchema,
  responseDescription: "Created thread",
  event: (_i, res) => ({
    type: "operator_thread.created",
    entityType: "operator_thread",
    entityId: res.thread.id,
  }),
  handler: async ({ db, actor, body }) => {
    const title =
      body.title ?? body.initialQuestion?.slice(0, 80) ?? "Operations briefing";
    const [thread] = await db
      .insert(tTbl)
      .values({ title, source: "web", createdByPrincipalId: actor.principalId })
      .returning(tCols);
    if (!body.initialQuestion)
      return { thread: thread!, messages: [], suggestedProposal: null };
    const ex = await appendExchange(
      db,
      actor,
      thread!.id,
      body.initialQuestion,
    );
    return {
      thread: thread!,
      messages: [ex.userMessage, ex.operatorMessage],
      suggestedProposal: ex.suggestedProposal,
    };
  },
});
const getThread = defineQuillsRoute({
  method: "get",
  path: "/assistant/operator/threads/{threadId}",
  operationId: "getQuillsOperatorThread",
  summary: "Get an Operator thread with messages and proposals",
  action: "read",
  params: s.threadParamsSchema,
  response: s.threadDetailResponseSchema,
  responseDescription: "Thread detail",
  errors: { 404: "Thread not found" },
  handler: async ({ db, params }) => {
    const [thread] = await db
      .select(tCols)
      .from(tTbl)
      .where(d.eq(tTbl.id, params.threadId));
    if (!thread) throw notFound("Operator thread");
    const [messages, proposals] = await Promise.all([
      db
        .select(mCols)
        .from(mTbl)
        .where(d.eq(mTbl.threadId, thread.id))
        .orderBy(d.asc(mTbl.createdAt))
        .limit(s.MAX_OPERATOR_MESSAGES),
      db
        .select(pCols)
        .from(pTbl)
        .where(d.eq(pTbl.threadId, thread.id))
        .orderBy(d.desc(pTbl.createdAt))
        .limit(s.MAX_OPERATOR_LIST_LIMIT),
    ]);
    return { thread, messages, proposals: proposals.map(fmtProp) };
  },
});
const postMessage = defineQuillsRoute({
  method: "post",
  path: "/assistant/operator/threads/{threadId}/messages",
  operationId: "postQuillsOperatorMessage",
  summary: "Ask Operator a question in a thread",
  action: "create",
  params: s.threadParamsSchema,
  body: s.postMessageBodySchema,
  response: s.messageExchangeResponseSchema,
  responseDescription: "Exchange",
  errors: { 404: "Thread not found" },
  event: {
    none: "Operator chat turns are stored in operator_messages; thread creation and proposals emit outbox events.",
  },
  handler: async ({ db, actor, params, body }) => {
    await assertThread(db, params.threadId);
    const ex = await appendExchange(db, actor, params.threadId, body.content);
    const now = new Date();
    await db
      .update(tTbl)
      .set({ lastMessageAt: now, updatedAt: now })
      .where(d.eq(tTbl.id, params.threadId));
    return ex;
  },
});
const listProposals = defineQuillsRoute({
  method: "get",
  path: "/assistant/operator/proposals",
  operationId: "listQuillsOperatorProposals",
  summary: "List Operator proposals",
  action: "read",
  query: s.listProposalsQuerySchema,
  response: s.proposalListResponseSchema,
  responseDescription: "Proposals",
  handler: async ({ db, query }) => {
    const where = d.and(
      query.status ? d.eq(pTbl.status, query.status) : undefined,
      query.targetType ? d.eq(pTbl.targetType, query.targetType) : undefined,
    );
    const rows = await db
      .select(pCols)
      .from(pTbl)
      .where(where)
      .orderBy(d.desc(pTbl.createdAt))
      .limit(query.limit);
    return { items: rows.map(fmtProp) };
  },
});
const createProposal = defineQuillsRoute({
  method: "post",
  path: "/assistant/operator/proposals",
  operationId: "createQuillsOperatorProposal",
  summary: "Create a pending Operator proposal",
  action: "create",
  body: s.createProposalBodySchema,
  response: s.operatorProposalSchema,
  responseDescription: "Pending proposal",
  errors: {
    400: "Invalid diffAfter or targetId",
    404: "Thread or target not found",
  },
  event: (_i, res) => propEv("operator_proposal.created", res),
  handler: async ({ db, actor, body }) => {
    if (body.threadId) await assertThread(db, body.threadId);
    if ((body.action === "create") === Boolean(body.targetId))
      throw new HTTPException(400, {
        message: "targetId is required only for update/disable",
      });
    const diffAfter = s.validateProposalDiffAfter(
      body.targetType,
      body.action,
      body.diffAfter,
    );
    const snap = body.targetId
      ? await tools.loadProposalTargetSnapshot(
          db,
          body.targetType,
          body.targetId,
        )
      : null;
    const [row] = await db
      .insert(pTbl)
      .values({
        threadId: body.threadId ?? null,
        targetType: body.targetType,
        targetId: snap?.normalizedId ?? null,
        action: body.action,
        title: body.title,
        rationale: body.rationale,
        diffBefore: snap?.snapshot ?? null,
        diffAfter,
        evidenceRefs: body.evidenceRefs,
        status: "pending" as const,
        proposedByPrincipalId: actor.principalId,
      })
      .returning(pCols);
    return fmtProp(row!);
  },
});
const applyProposal = defineQuillsRoute({
  ...reviewBase,
  path: "/assistant/operator/proposals/{proposalId}/apply",
  operationId: "applyQuillsOperatorProposal",
  summary: "Approve and apply a pending Operator proposal",
  callerActions: true,
  responseDescription: "Applied proposal",
  errors: {
    400: "Invalid diff fields",
    404: "Not found",
    409: "Conflict or not pending",
  },
  event: (_i, res, raw) => {
    const t = (raw as AppliedRaw)._ev;
    return [
      propEv("operator_proposal.applied", res, t.targetId),
      { type: t.eventType, entityType: t.entityType, entityId: t.targetId },
    ];
  },
  handler: async ({ db, actor, actions, params, body }) => {
    const p = await lockPending(db, params.proposalId);
    s.enforceProposalApplyPermission(p, actions);
    const ev = await tools.applyProposalTargetChange(db, actor, p);
    const updated = await finishProposal(db, actor, p.id, {
      status: "applied",
      reviewNote: body.reviewNote,
      targetId: ev.targetId,
    });
    return { ...updated, _ev: ev };
  },
});

const rejectProposal = defineQuillsRoute({
  ...reviewBase,
  path: "/assistant/operator/proposals/{proposalId}/reject",
  operationId: "rejectQuillsOperatorProposal",
  summary: "Reject a pending Operator proposal",
  responseDescription: "Rejected proposal",
  errors: { 404: "Proposal not found", 409: "Proposal is not pending" },
  event: (_i, res) => propEv("operator_proposal.rejected", res),
  handler: async ({ db, actor, params, body }) =>
    finishProposal(db, actor, (await lockPending(db, params.proposalId)).id, {
      status: "rejected",
      reviewNote: body.reviewNote,
    }),
});

export const operatorRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...getOverview)
  .openapi(...listThreads)
  .openapi(...createThread)
  .openapi(...getThread)
  .openapi(...postMessage)
  .openapi(...listProposals)
  .openapi(...createProposal)
  .openapi(...applyProposal)
  .openapi(...rejectProposal);

export default operatorRouter;
