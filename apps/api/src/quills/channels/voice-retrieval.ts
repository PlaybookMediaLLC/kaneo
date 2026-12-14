// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import {
  DEFAULT_DECLINE_TOPICS,
  buildHandoffSummary,
  evaluateRetrievalGate,
  isExplicitHumanRequest,
  matchDeclineTopic,
  type DeclineTopicRule,
  type GroundedSource,
} from "@quills/ai/customer-agent";
import { and, asc, desc, eq, ilike, isNotNull, isNull, or } from "drizzle-orm";
import { agentDeclineTopics } from "../../database/quills/schema/agent-guardrails";
import { assistantSnippets } from "../../database/quills/schema/assistant";
import {
  helpCenterArticles,
  helpCenterCategories,
} from "../../database/quills/schema/kb";
import { escapeLikePattern } from "../../search/like-pattern";
import type { Database } from "../framework/define-route";
import {
  extractVoiceKeywords,
  lexicalVoiceScore,
  trimForSpeech,
} from "./voice-schema";

export type VoiceTurnCitation = {
  type: "article" | "snippet";
  id: string;
  title: string;
  url: string;
};

export type VoiceTurnDecision =
  | { action: "reply"; replyText: string; citations: VoiceTurnCitation[] }
  | {
      action: "handoff";
      spokenText: string;
      handoffReason: string;
      handoffNote: string;
    };

async function loadDeclineTopics(
  db: Database,
): Promise<readonly DeclineTopicRule[]> {
  const rows = await db
    .select({
      slug: agentDeclineTopics.slug,
      label: agentDeclineTopics.label,
      policy: agentDeclineTopics.policy,
      examples: agentDeclineTopics.examples,
      enabled: agentDeclineTopics.enabled,
    })
    .from(agentDeclineTopics)
    .orderBy(asc(agentDeclineTopics.slug))
    .limit(100);
  return rows.length > 0 ? rows : DEFAULT_DECLINE_TOPICS;
}

async function queryPublicArticles(
  db: Database,
  keywords: readonly string[],
): Promise<GroundedSource[]> {
  const preds = keywords.map((kw) => {
    const pattern = `%${escapeLikePattern(kw)}%`;
    return or(
      ilike(helpCenterArticles.title, pattern),
      ilike(helpCenterArticles.content, pattern),
    );
  });
  const rows = await db
    .select({
      id: helpCenterArticles.id,
      title: helpCenterArticles.title,
      content: helpCenterArticles.content,
      slug: helpCenterArticles.slug,
      urlId: helpCenterArticles.urlId,
      articleSegments: helpCenterArticles.segmentIds,
      categorySegments: helpCenterCategories.segmentIds,
    })
    .from(helpCenterArticles)
    .innerJoin(
      helpCenterCategories,
      eq(helpCenterCategories.id, helpCenterArticles.categoryId),
    )
    .where(
      and(
        isNotNull(helpCenterArticles.publishedAt),
        isNull(helpCenterArticles.deletedAt),
        isNull(helpCenterCategories.deletedAt),
        eq(helpCenterCategories.isPublic, true),
        or(...preds),
      ),
    )
    .orderBy(desc(helpCenterArticles.updatedAt))
    .limit(10);
  return rows
    .filter(
      (a) => a.articleSegments.length === 0 && a.categorySegments.length === 0,
    )
    .map((a) => ({
      id: a.id,
      type: "article",
      title: a.title,
      excerpt: a.content,
      url: `/hc/articles/${a.urlId}-${a.slug}`,
      score: lexicalVoiceScore(keywords, `${a.title} ${a.content}`),
    }));
}

async function queryPublicSnippets(
  db: Database,
  keywords: readonly string[],
): Promise<GroundedSource[]> {
  const preds = keywords.map((kw) => {
    const pattern = `%${escapeLikePattern(kw)}%`;
    return or(
      ilike(assistantSnippets.title, pattern),
      ilike(assistantSnippets.content, pattern),
    );
  });
  const rows = await db
    .select({
      id: assistantSnippets.id,
      title: assistantSnippets.title,
      content: assistantSnippets.content,
    })
    .from(assistantSnippets)
    .where(
      and(
        eq(assistantSnippets.enabled, true),
        eq(assistantSnippets.audience, "public"),
        or(...preds),
      ),
    )
    .orderBy(desc(assistantSnippets.updatedAt))
    .limit(10);
  return rows.map((s) => ({
    id: s.id,
    type: "snippet",
    title: s.title,
    excerpt: s.content,
    url: "",
    score: lexicalVoiceScore(keywords, `${s.title} ${s.content}`),
  }));
}

async function retrievePublicSources(
  db: Database,
  keywords: readonly string[],
): Promise<GroundedSource[]> {
  if (keywords.length === 0) return [];
  const [articles, snippets] = await Promise.all([
    queryPublicArticles(db, keywords),
    queryPublicSnippets(db, keywords),
  ]);
  return [...articles, ...snippets].sort(
    (a, b) => (b.score ?? 0) - (a.score ?? 0),
  );
}

function makeHandoff(
  transcript: string,
  reason: string,
  spokenText: string,
  sources: readonly GroundedSource[],
): VoiceTurnDecision {
  const { note } = buildHandoffSummary({
    agentName: "Voice AI",
    customerQuestion: transcript,
    reason,
    attemptedSteps: [
      "Evaluated decline policy and searched public knowledge base.",
    ],
    sourcesConsulted: sources.map((s) => ({
      id: s.id,
      title: s.title,
      url: s.url,
    })),
  });
  return {
    action: "handoff",
    spokenText,
    handoffReason: reason,
    handoffNote: note,
  };
}

/** Evaluates a voice customer transcript against decline topics and public KB/snippets. */
export async function evaluateVoiceTurn(
  db: Database,
  input: { workspaceId: string; conversationId: string; transcript: string },
): Promise<VoiceTurnDecision> {
  const transcript = input.transcript.trim();
  if (!transcript) {
    return makeHandoff(
      "(empty transcript)",
      "empty_transcript",
      "I didn't catch that. Let me connect you with a teammate.",
      [],
    );
  }
  if (isExplicitHumanRequest(transcript)) {
    return makeHandoff(
      transcript,
      "explicit_request",
      "Of course, I am connecting you with a teammate now.",
      [],
    );
  }
  const decline = matchDeclineTopic(transcript, await loadDeclineTopics(db));
  if (decline.matched && decline.topic.policy === "always_handoff") {
    return makeHandoff(
      transcript,
      `decline_topic:${decline.topic.slug}`,
      "A teammate will be best suited to help with that. Connecting you now.",
      [],
    );
  }
  const candidates = await retrievePublicSources(
    db,
    extractVoiceKeywords(transcript),
  );
  const gate = evaluateRetrievalGate(candidates);
  if (!gate.allowed) {
    return makeHandoff(
      transcript,
      decline.matched ? `decline_topic:${decline.topic.slug}` : gate.reason,
      "I want to make sure you get an accurate answer. Let me connect you with a teammate.",
      candidates,
    );
  }
  const top = gate.qualifyingSources[0]!;
  return {
    action: "reply",
    replyText: decline.matched
      ? trimForSpeech(top.excerpt, 280)
      : trimForSpeech(`${top.title}: ${top.excerpt}`, 320),
    citations: gate.qualifyingSources.slice(0, 3).map((s) => ({
      type: s.type === "article" ? "article" : "snippet",
      id: s.id,
      title: s.title,
      url: s.url,
    })),
  };
}
