import { createId, type TypeId } from "@kaneo/ids";
import { and, asc, isNotNull, isNull } from "drizzle-orm";
import type { Database, QuillsActor } from "../../../database/quills/client";
import { helpCenterArticles } from "../../../database/quills/schema/kb";
import {
  operatorMessages,
  operatorProposals,
  operatorThreads,
} from "../../../database/quills/schema/operator";
import {
  OPERATOR_MESSAGE_SPECS,
  OPERATOR_THREAD_SPECS,
  STATIC_OPERATOR_PROPOSALS,
  type EvidenceKey,
} from "./track-c-operator-data";

const HOUR = 3_600_000;
type ThreadId = TypeId<"op_thr">;
type EvidenceMap = Record<EvidenceKey, Record<string, unknown>>;

interface SeededQaRef {
  id: string;
  score: number;
  channel: string;
  summary: string;
}

interface TargetArticle {
  id: typeof helpCenterArticles.$inferSelect.id;
  title: string;
  description: string | null;
  content: string;
}

function buildEvidenceMap(
  qaRefs: SeededQaRef[],
  article: TargetArticle | undefined,
): EvidenceMap {
  return {
    qa1: qaRefs[0]
      ? {
          kind: "qa_evaluation",
          id: qaRefs[0].id,
          label: `Flagged QA (${qaRefs[0].score}/100, ${qaRefs[0].channel})`,
          detail: qaRefs[0].summary,
        }
      : {
          kind: "spike",
          id: "escalation_rate:recent",
          label: "[high] escalation_rate",
          detail: "Billing refund escalations rose +38% over 7d baseline.",
        },
    qa2: qaRefs[1]
      ? {
          kind: "qa_evaluation",
          id: qaRefs[1].id,
          label: `Flagged QA (${qaRefs[1].score}/100, ${qaRefs[1].channel})`,
          detail: qaRefs[1].summary,
        }
      : {
          kind: "spike",
          id: "qa_score:recent",
          label: "[medium] average_qa_score",
          detail: "SAML accuracy dipped below 70 on 3 tickets.",
        },
    kb: article
      ? {
          kind: "kb_article",
          id: article.id,
          label: article.title,
          detail: "Cited in 14 recent billing & onboarding threads.",
        }
      : {
          kind: "knowledge_suggestion",
          id: "gap_billing_proration",
          label: "Gap: Annual seat proration examples",
          detail:
            "Customers frequently ask how mid-cycle seat upgrades prorate.",
        },
  };
}

function buildKbProposal(
  actor: QuillsActor,
  threadId: ThreadId,
  article: TargetArticle | undefined,
  ev: EvidenceMap,
  now: number,
): typeof operatorProposals.$inferInsert {
  const ts = new Date(now - 2 * HOUR);
  if (!article) {
    return {
      threadId,
      targetType: "kb_article",
      targetId: null,
      action: "create",
      title: "Create Billing Proration & Refund Policy FAQ",
      rationale:
        "Addresses recurring billing refund and proration escalations.",
      diffBefore: null,
      diffAfter: {
        title: "Billing Proration & Refund Policy",
        description: "How mid-cycle upgrades and refund approvals work.",
        content:
          "## Mid-cycle seat proration\n\nSeat upgrades prorate automatically to the day. Refunds above $500 require Billing & Finance approval.",
        published: true,
      },
      evidenceRefs: [ev.qa1],
      status: "pending",
      proposedByPrincipalId: actor.principalId,
      createdAt: ts,
      updatedAt: ts,
    };
  }
  return {
    threadId,
    targetType: "kb_article",
    targetId: article.id,
    action: "update",
    title: "Add Proration & Refund Threshold Examples to Help Center Guide",
    rationale:
      "Flagged billing QA evaluations show missing proration examples caused repeated escalations across WhatsApp, Messenger, and Voice.",
    diffBefore: {
      title: article.title,
      description: article.description,
      content: article.content.slice(0, 600),
      published: true,
    },
    diffAfter: {
      title: article.title,
      description:
        "Updated guide with mid-cycle seat proration formulas and refund approval timelines.",
      content: `${article.content.slice(0, 420)}\n\n## Mid-cycle seat proration & refunds\n\n- Seat upgrades prorate automatically to the exact day remaining in the billing cycle.\n- Refund requests up to $500 process immediately; requests above $500 route to Billing & Finance.`,
      published: true,
    },
    evidenceRefs: [ev.qa1, ev.kb],
    status: "pending",
    proposedByPrincipalId: actor.principalId,
    createdAt: ts,
    updatedAt: ts,
  };
}

function buildAllProposals(
  actor: QuillsActor,
  ids: [ThreadId, ThreadId, ThreadId],
  article: TargetArticle | undefined,
  ev: EvidenceMap,
  now: number,
): Array<typeof operatorProposals.$inferInsert> {
  const staticRows: Array<typeof operatorProposals.$inferInsert> =
    STATIC_OPERATOR_PROPOSALS.map((p) => {
      const reviewedAt =
        p.reviewedHoursAgo === null
          ? null
          : new Date(now - p.reviewedHoursAgo * HOUR);
      return {
        threadId: ids[p.threadIdx],
        targetType: p.targetType,
        targetId: null,
        action: p.action,
        title: p.title,
        rationale: p.rationale,
        diffBefore: null,
        diffAfter: p.diffAfter,
        evidenceRefs: p.evidenceKeys.map((k) => ev[k]),
        status: p.status,
        proposedByPrincipalId: actor.principalId,
        reviewedByPrincipalId: reviewedAt ? actor.principalId : null,
        reviewNote: p.reviewNote,
        reviewedAt,
        createdAt: new Date(now - p.createdHoursAgo * HOUR),
        updatedAt: reviewedAt ?? new Date(now - p.createdHoursAgo * HOUR),
      };
    });
  return [
    staticRows[0]!,
    buildKbProposal(actor, ids[0], article, ev, now),
    ...staticRows.slice(1),
  ];
}

function buildThreadsAndMessages(
  actor: QuillsActor,
  ids: [ThreadId, ThreadId, ThreadId],
  ev: EvidenceMap,
  now: number,
) {
  const threads: Array<typeof operatorThreads.$inferInsert> =
    OPERATOR_THREAD_SPECS.map((spec, idx) => ({
      id: ids[idx]!,
      title: spec.title,
      source: spec.source,
      externalChannelRef: spec.externalChannelRef ?? null,
      createdByPrincipalId: actor.principalId,
      lastMessageAt: new Date(now - spec.lastMsgHoursAgo * HOUR),
      createdAt: new Date(now - spec.createdHoursAgo * HOUR),
      updatedAt: new Date(now - spec.lastMsgHoursAgo * HOUR),
    }));
  const messages: Array<typeof operatorMessages.$inferInsert> =
    OPERATOR_MESSAGE_SPECS.map((m) => ({
      threadId: ids[m.threadIdx],
      role: m.role,
      content: m.content,
      evidence: m.evidenceKeys.map((k) => ev[k]),
      authorPrincipalId: m.role === "user" ? actor.principalId : null,
      createdAt: new Date(now - m.hoursAgo * HOUR),
    }));
  return { threads, messages };
}

export async function seedOperatorData(
  db: Database,
  actor: QuillsActor,
  qaRefs: SeededQaRef[],
) {
  if ((await db.$count(operatorThreads)) > 0) {
    return { operatorThreads: 0, operatorMessages: 0, operatorProposals: 0 };
  }
  const [article] = await db
    .select({
      id: helpCenterArticles.id,
      title: helpCenterArticles.title,
      description: helpCenterArticles.description,
      content: helpCenterArticles.content,
    })
    .from(helpCenterArticles)
    .where(
      and(
        isNull(helpCenterArticles.deletedAt),
        isNotNull(helpCenterArticles.publishedAt),
      ),
    )
    .orderBy(asc(helpCenterArticles.createdAt), asc(helpCenterArticles.id))
    .limit(1);

  const now = Date.now();
  const ids: [ThreadId, ThreadId, ThreadId] = [
    createId("operator_thread"),
    createId("operator_thread"),
    createId("operator_thread"),
  ];
  const ev = buildEvidenceMap(qaRefs, article);
  const { threads, messages } = buildThreadsAndMessages(actor, ids, ev, now);
  const proposals = buildAllProposals(actor, ids, article, ev, now);
  await db.insert(operatorThreads).values(threads);
  await db.insert(operatorMessages).values(messages);
  await db.insert(operatorProposals).values(proposals);
  return {
    operatorThreads: threads.length,
    operatorMessages: messages.length,
    operatorProposals: proposals.length,
  };
}
