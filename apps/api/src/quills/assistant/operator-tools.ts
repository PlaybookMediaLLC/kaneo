// Operational analytics DB queries, grounded briefing loader, and transactional target mutations.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { OPEN_STATUSES } from "@quills/ai/teach";
import * as d from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { agentSkills as skTbl } from "../../database/quills/schema/agent-skills";
import { assistantInvolvements as aiTbl } from "../../database/quills/schema/assistant";
import { assistantGuidanceRules as gTbl } from "../../database/quills/schema/assistant-guidance";
import { conversations as cTbl } from "../../database/quills/schema/conversation";
import { feedbackSignals as sigTbl } from "../../database/quills/schema/feedback-signals";
import * as kbSchema from "../../database/quills/schema/kb";
import { knowledgeSuggestions as ksTbl } from "../../database/quills/schema/knowledge-suggestions";
import * as opDb from "../../database/quills/schema/operator";
import { qaEvaluations as qaTbl } from "../../database/quills/schema/qa-monitors";
import * as hc from "../content/help-center/shared";
import type { Database, QuillsActor as Act } from "../framework/define-route";
import * as s from "./operator-schema";

type Rec = Record<string, unknown>;
type TType = opDb.OperatorProposalTargetType;
type ProposalInput = {
  targetType: TType;
  targetId: string | null;
  action: opDb.OperatorProposalAction;
  diffAfter: Rec;
};
type EvType =
  | `help_center.article_${"created" | "updated" | "unpublished"}`
  | `assistant_${"skill" | "guidance"}.${"created" | "updated"}`;
type Ent = "article" | "assistant_skill" | "assistant_guidance";
type EvKind = s.OperatorEvidenceRef["kind"];
export type AppliedTargetOutcome = {
  targetId: string;
  entityType: Ent;
  eventType: EvType;
};
const [DAY_MS, MAX_ITEMS, ds] = [86_400_000, 100, s.proposalDiffSchemas];
const cnt = d.sql<number>`count(*)::int`;
const filt = (w: d.SQL) => d.sql<number>`count(*) FILTER (WHERE ${w})::int`;
const fail = (status: 404 | 409, message: string): never => {
  throw new HTTPException(status, { message });
};
const must = <T>(v: T | undefined, name: string): T =>
  v ?? fail(404, `${name} not found`);
const out = (
  entityType: Ent,
  eventType: EvType,
  targetId: string,
): AppliedTargetOutcome => ({ targetId, entityType, eventType });
const mapEv = <T>(
  xs: T[],
  kind: EvKind,
  fn: (x: T) => [string, string, string?],
): s.OperatorEvidenceRef[] =>
  xs.map((x) => {
    const [id, label, detail] = fn(x);
    return { kind, id, label, detail };
  });
async function fetchMetrics(db: Database, since: Date) {
  const lim = s.MAX_OPERATOR_WINDOW_DAYS;
  const day = (t: { createdAt: d.AnyColumn }) =>
    d.sql`date_trunc('day', ${t.createdAt} AT TIME ZONE 'UTC')`;
  const fmt = (e: d.SQL) => d.sql<string>`to_char(${e}, 'YYYY-MM-DD')`;
  const [cD, iD, qD] = [day(cTbl), day(aiTbl), day(qaTbl)];
  const avg = d.sql<
    number | null
  >`round(avg(${qaTbl.overallScore})::numeric, 1)::float`;
  const [conv, inv, qa, signals, suggestions, proposals] = await Promise.all([
    db
      .select({ day: fmt(cD), total: cnt })
      .from(cTbl)
      .where(d.gte(cTbl.createdAt, since))
      .groupBy(cD)
      .limit(lim),
    db
      .select({
        day: fmt(iD),
        total: cnt,
        escalations: filt(d.eq(aiTbl.status, "handed_off")),
      })
      .from(aiTbl)
      .where(d.gte(aiTbl.createdAt, since))
      .groupBy(iD)
      .limit(lim),
    db
      .select({
        day: fmt(qD),
        avgScore: avg,
        flagged: filt(d.eq(qaTbl.flagged, true)),
        failed: filt(d.eq(qaTbl.passed, false)),
      })
      .from(qaTbl)
      .where(d.gte(qaTbl.createdAt, since))
      .groupBy(qD)
      .limit(lim),
    db.$count(sigTbl, d.eq(sigTbl.status, "pending")),
    db.$count(ksTbl, d.inArray(ksTbl.status, [...OPEN_STATUSES])),
    db.$count(
      opDb.operatorProposals,
      d.eq(opDb.operatorProposals.status, "pending"),
    ),
  ]);
  return { conv, inv, qa, signals, suggestions, proposals };
}
/** Loads bounded operational metrics, anomaly spikes, and ranked improvement priorities. */
export async function loadOperationalOverview(db: Database, days = 14) {
  const n = Math.min(s.MAX_OPERATOR_WINDOW_DAYS, Math.max(1, Math.floor(days)));
  const d0 = new Date();
  const t0 =
    Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate()) -
    (n - 1) * DAY_MS;
  const labels = Array.from({ length: n }, (_, i) =>
    new Date(t0 + i * DAY_MS).toISOString().slice(0, 10),
  );
  const raw = await fetchMetrics(db, new Date(t0));
  return s.buildOperationalOverview(n, labels, raw);
}
async function loadEvidence(db: Database): Promise<s.OperatorEvidenceRef[]> {
  const [q, k, f] = [qaTbl, ksTbl, sigTbl];
  const [qa, ks, sig] = await Promise.all([
    db
      .select({
        id: q.id,
        overallScore: q.overallScore,
        channel: q.channel,
        summary: q.summary,
      })
      .from(q)
      .where(d.eq(q.flagged, true))
      .orderBy(d.desc(q.createdAt))
      .limit(5),
    db
      .select({
        id: k.id,
        topic: k.topic,
        candidateTitle: k.candidateTitle,
        evidenceCount: k.evidenceCount,
      })
      .from(k)
      .where(d.inArray(k.status, [...OPEN_STATUSES]))
      .orderBy(d.desc(k.gap), d.desc(k.evidenceCount))
      .limit(5),
    db
      .select({
        id: f.id,
        suggestedTitle: f.suggestedTitle,
        excerpt: f.excerpt,
      })
      .from(f)
      .where(d.eq(f.status, "pending"))
      .orderBy(d.desc(f.createdAt))
      .limit(5),
  ]);
  return [
    ...mapEv(qa, "qa_evaluation", (x) => [
      x.id,
      `Flagged QA (${x.overallScore}/100, ${x.channel})`,
      x.summary?.slice(0, 240),
    ]),
    ...mapEv(ks, "knowledge_suggestion", (x) => [
      x.id,
      `Gap: ${x.candidateTitle} (${x.evidenceCount})`,
      x.topic.slice(0, 200),
    ]),
    ...mapEv(sig, "feedback_signal", (x) => [
      x.id,
      `Signal: ${x.suggestedTitle}`,
      x.excerpt.slice(0, 200),
    ]),
  ];
}

/** Synthesizes a grounded operational briefing citing workspace metrics and evidence (read-only). */
export async function answerOperatorQuestion(
  db: Database,
  _actor: Act,
  input: { question: string; threadId?: string },
) {
  const [overview, ev] = await Promise.all([
    loadOperationalOverview(db, 14),
    loadEvidence(db),
  ]);
  const { summary: m, spikes, priorities, windowDays } = overview;
  const sp = s.detectSuggestedProposal(input.question, overview, ev);
  const qa = m.averageQaScore !== null ? `${m.averageQaScore}/100` : "n/a";
  const top = priorities
    .slice(0, 3)
    .map(
      (p, i) =>
        `${i + 1}. ${p.title} (${p.suggestedTarget}/${p.suggestedAction})`,
    );
  const lines = [
    `Operational snapshot (${windowDays}d): ${m.conversations} conversations, ${m.aiInvolvements} AI involvements, ${m.escalations} escalations (${(m.escalationRate * 100).toFixed(1)}%), avg QA ${qa}.`,
    `Backlog: ${m.flaggedQaCount} flagged QA (${m.failedQaCount} failed), ${m.pendingKnowledgeSuggestions} knowledge gaps, ${m.pendingFeedbackSignals} signals, ${m.pendingProposals} pending proposals.`,
    spikes.length &&
      `Anomalies: ${spikes.map((x) => `[${x.severity}] ${x.summary}`).join(" ")}`,
    top.length && `Top priorities: ${top.join("; ")}.`,
    sp && `Suggested proposal: "${sp.title}" (${sp.targetType}/${sp.action}).`,
  ].filter(Boolean);
  const spRefs = mapEv(spikes, "spike", (x) => [
    `${x.metric}:${x.bucketLabel}`,
    `[${x.severity}] ${x.metric}`,
    x.summary,
  ]);
  return {
    reply: lines.join("\n\n"),
    evidence: [...spRefs, ...ev].slice(0, 12),
    overview,
    suggestedProposal: sp,
  };
}

/** Reads explicit allowlisted fields from the target entity in the caller's workspace for diffBefore. */
export async function loadProposalTargetSnapshot(
  db: Database,
  type: TType,
  targetId: string,
) {
  if (type === "kb_article") {
    const kb = kbSchema.helpCenterArticles;
    const id = s.parseTargetId(targetId, "article");
    const [r] = await db
      .select({
        title: kb.title,
        description: kb.description,
        content: kb.content,
        publishedAt: kb.publishedAt,
      })
      .from(kb)
      .where(d.and(d.eq(kb.id, id), d.isNull(kb.deletedAt)));
    const { publishedAt, ...rest } = must(r, "KB article");
    return {
      normalizedId: id,
      snapshot: { ...rest, published: publishedAt !== null } as Rec,
    };
  }
  if (type === "agent_skill") {
    const id = s.parseTargetId(targetId, "skill");
    const [r] = await db
      .select({
        name: skTbl.name,
        whenToUse: skTbl.whenToUse,
        instructions: skTbl.instructions,
        assignments: skTbl.assignments,
        allowedTools: skTbl.allowedTools,
        enabled: skTbl.enabled,
      })
      .from(skTbl)
      .where(d.eq(skTbl.id, id));
    return { normalizedId: id, snapshot: { ...must(r, "Skill") } as Rec };
  }
  const id = s.parseTargetId(targetId, "assistant_guidance");
  const [r] = await db
    .select({
      name: gTbl.name,
      appliesWhen: gTbl.appliesWhen,
      instruction: gTbl.instruction,
      agent: gTbl.agent,
      enabled: gTbl.enabled,
    })
    .from(gTbl)
    .where(d.eq(gTbl.id, id));
  return { normalizedId: id, snapshot: { ...must(r, "Guidance rule") } as Rec };
}

async function applyKbCreate(db: Database, actor: Act, raw: Rec) {
  const v = ds.kb_article.create.parse(raw);
  const [kb, cats] = [
    kbSchema.helpCenterArticles,
    kbSchema.helpCenterCategories,
  ];
  if (v.categoryId) {
    const [cat] = await db
      .select({ id: cats.id })
      .from(cats)
      .where(d.and(d.eq(cats.id, v.categoryId), d.isNull(cats.deletedAt)));
    must(cat, "Category");
  }
  const categoryId = v.categoryId ?? (await hc.defaultCategoryId(db));
  const taken = async (c: string) =>
    (await db.select({ id: kb.id }).from(kb).where(d.eq(kb.slug, c)).limit(1))
      .length > 0;
  const base = v.slug ?? hc.slugify(v.title, "article");
  const slug = await hc.freeSlug(base, taken);
  const [r] = await db
    .insert(kb)
    .values({
      categoryId,
      title: v.title,
      content: v.content,
      slug,
      description: v.description ?? null,
      principalId: actor.principalId,
      publishedAt: v.published ? new Date() : null,
      sourceType: "manual",
    })
    .returning({ id: kb.id });
  return out("article", "help_center.article_created", r!.id);
}
async function applyKbMutate(db: Database, p: ProposalInput) {
  const kb = kbSchema.helpCenterArticles;
  const id = s.parseTargetId(p.targetId ?? "", "article");
  const isDis = p.action === "disable";
  const { published, ...rest } = isDis
    ? { published: false as const }
    : ds.kb_article.update.parse(p.diffAfter);
  const publishedAt =
    published === undefined ? undefined : published ? new Date() : null;
  const contentJson =
    "content" in rest && rest.content !== undefined ? null : undefined;
  const [r] = await db
    .update(kb)
    .set({ ...rest, contentJson, publishedAt, updatedAt: new Date() })
    .where(d.and(d.eq(kb.id, id), d.isNull(kb.deletedAt)))
    .returning({ id: kb.id });
  const ev: EvType = isDis
    ? "help_center.article_unpublished"
    : "help_center.article_updated";
  return out("article", ev, must(r, "KB article").id);
}
async function applySkill(db: Database, actor: Act, p: ProposalInput) {
  const dup = (e: unknown) =>
    hc.rethrowUnique(e, "Another skill has this name");
  if (p.action === "create") {
    if ((await db.$count(skTbl)) >= MAX_ITEMS)
      fail(409, `Max ${MAX_ITEMS} skills`);
    const [r] = await db
      .insert(skTbl)
      .values({
        assignments: { agent: false, copilot: true },
        allowedTools: [],
        enabled: true,
        ...ds.agent_skill.create.parse(p.diffAfter),
        createdByPrincipalId: actor.principalId,
      })
      .returning({ id: skTbl.id })
      .catch(dup);
    return out("assistant_skill", "assistant_skill.created", r!.id);
  }
  const id = s.parseTargetId(p.targetId ?? "", "skill");
  const patch =
    p.action === "disable"
      ? { enabled: false }
      : ds.agent_skill.update.parse(p.diffAfter);
  const [r] = await db
    .update(skTbl)
    .set({ ...patch, updatedAt: new Date() })
    .where(d.eq(skTbl.id, id))
    .returning({ id: skTbl.id })
    .catch(dup);
  return out("assistant_skill", "assistant_skill.updated", must(r, "Skill").id);
}
async function applyGuidance(db: Database, actor: Act, p: ProposalInput) {
  if (p.action === "create") {
    const last = d.sql<number>`coalesce(max(${gTbl.priority}), -1)::int`;
    const [st] = await db.select({ n: cnt, last }).from(gTbl);
    if ((st?.n ?? 0) >= MAX_ITEMS) fail(409, `Max ${MAX_ITEMS} rules`);
    const [r] = await db
      .insert(gTbl)
      .values({
        appliesWhen: null,
        agent: "agent",
        enabled: true,
        ...ds.assistant_guidance.create.parse(p.diffAfter),
        priority: (st?.last ?? -1) + 1,
        createdById: actor.principalId,
      })
      .returning({ id: gTbl.id });
    return out("assistant_guidance", "assistant_guidance.created", r!.id);
  }
  const id = s.parseTargetId(p.targetId ?? "", "assistant_guidance");
  const patch =
    p.action === "disable"
      ? { enabled: false }
      : ds.assistant_guidance.update.parse(p.diffAfter);
  const [r] = await db
    .update(gTbl)
    .set({ ...patch, updatedAt: new Date() })
    .where(d.eq(gTbl.id, id))
    .returning({ id: gTbl.id });
  const hit = must(r, "Guidance rule");
  return out("assistant_guidance", "assistant_guidance.updated", hit.id);
}

/** Applies a validated human-approved proposal inside the caller's scoped transaction. */
export async function applyProposalTargetChange(
  db: Database,
  actor: Act,
  p: ProposalInput,
): Promise<AppliedTargetOutcome> {
  if (p.targetType === "kb_article")
    return p.action === "create"
      ? applyKbCreate(db, actor, p.diffAfter)
      : applyKbMutate(db, p);
  return p.targetType === "agent_skill"
    ? applySkill(db, actor, p)
    : applyGuidance(db, actor, p);
}
