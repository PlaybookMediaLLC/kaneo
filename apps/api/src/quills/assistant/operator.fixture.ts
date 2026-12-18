import {
  helpCenterArticles,
  helpCenterCategories,
} from "../../database/quills/schema/kb";
import {
  operatorProposals,
  operatorThreads,
} from "../../database/quills/schema/operator";
import { empty, fixture, type ContractEnv } from "../framework/contract";

async function seedThread(env: ContractEnv, ws: string) {
  return env.scoped(ws, async (db, actor) => {
    const [row] = await db
      .insert(operatorThreads)
      .values({
        title: `Ops thread ${env.id("op_thr")}`,
        source: "web",
        createdByPrincipalId: actor.principalId,
      })
      .returning({ id: operatorThreads.id });
    return row!.id;
  });
}

async function seedArticle(env: ContractEnv, ws: string) {
  return env.scoped(ws, async (db, actor) => {
    const [cat] = await db
      .insert(helpCenterCategories)
      .values({ name: "Operator Docs", slug: env.id("cat") })
      .returning({ id: helpCenterCategories.id });
    const [article] = await db
      .insert(helpCenterArticles)
      .values({
        categoryId: cat!.id,
        title: "Original Refund Policy",
        slug: env.id("article"),
        content: "Refunds are reviewed within 14 days.",
        principalId: actor.principalId,
      })
      .returning({ id: helpCenterArticles.id });
    return article!.id;
  });
}

async function seedKbProposal(env: ContractEnv, ws: string) {
  const articleId = await seedArticle(env, ws);
  return env.scoped(ws, async (db, actor) => {
    const [row] = await db
      .insert(operatorProposals)
      .values({
        targetType: "kb_article",
        targetId: articleId,
        action: "update",
        title: "Clarify refund policy",
        rationale: "Reduce billing escalations.",
        diffBefore: {
          title: "Original Refund Policy",
          description: null,
          content: "Refunds are reviewed within 14 days.",
          published: false,
        },
        diffAfter: { title: "Updated Refund Policy" },
        evidenceRefs: [],
        status: "pending",
        proposedByPrincipalId: actor.principalId,
      })
      .returning({ id: operatorProposals.id });
    return row!.id;
  });
}

export const getQuillsOperatorOverview = empty;

export const listQuillsOperatorThreads = empty;

export const createQuillsOperatorThread = fixture({
  seed: async () => ({}),
  valid: () => ({
    body: {
      title: "Weekly ops review",
      initialQuestion: "Summarize operational health and spikes.",
    },
  }),
});

export const getQuillsOperatorThread = fixture({
  seed: async (env) => ({
    aId: await seedThread(env, env.a),
    bId: await seedThread(env, env.b),
  }),
  valid: (s) => ({ params: { threadId: s.aId } }),
  foreign: (s) => ({ threadId: s.bId }),
});

export const postQuillsOperatorMessage = fixture({
  seed: async (env) => ({
    aId: await seedThread(env, env.a),
    bId: await seedThread(env, env.b),
  }),
  valid: (s) => ({
    params: { threadId: s.aId },
    body: { content: "Which QA issues should we address first?" },
  }),
  foreign: (s) => ({ threadId: s.bId }),
});

export const listQuillsOperatorProposals = empty;

export const createQuillsOperatorProposal = fixture({
  seed: async (env) => ({
    threadA: await seedThread(env, env.a),
    threadB: await seedThread(env, env.b),
    articleA: await seedArticle(env, env.a),
    articleB: await seedArticle(env, env.b),
  }),
  valid: (s) => ({
    body: {
      threadId: s.threadA,
      targetType: "kb_article",
      targetId: s.articleA,
      action: "update",
      title: "Clarify billing guide",
      rationale: "Addresses repeated billing escalations.",
      diffAfter: { title: "Billing & Refund Guide" },
      evidenceRefs: [],
    },
  }),
  foreign: (s) => ({
    threadId: s.threadB,
    targetId: s.articleB,
  }),
});

export const applyQuillsOperatorProposal = fixture({
  seed: async (env) => ({
    aId: await seedKbProposal(env, env.a),
    bId: await seedKbProposal(env, env.b),
  }),
  valid: (s) => ({
    params: { proposalId: s.aId },
    body: { reviewNote: "Approved by support lead" },
  }),
  foreign: (s) => ({ proposalId: s.bId }),
});

export const rejectQuillsOperatorProposal = fixture({
  seed: async (env) => ({
    aId: await seedKbProposal(env, env.a),
    bId: await seedKbProposal(env, env.b),
  }),
  valid: (s) => ({
    params: { proposalId: s.aId },
    body: { reviewNote: "Out of scope for this sprint" },
  }),
  foreign: (s) => ({ proposalId: s.bId }),
});
