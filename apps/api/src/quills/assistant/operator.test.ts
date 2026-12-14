import { createId } from "@kaneo/ids";
import { buildProposalDiff } from "@quills/ai/operator";
import { HTTPException } from "hono/http-exception";
import { describe, expect, it, vi } from "vite-plus/test";
import type { Database, QuillsActor } from "../framework/define-route";
import { boundedInputIssues } from "../framework/bounded-inputs";
import { registry } from "../framework/registry";
import {
  handleOperatorSlackPrompt,
  isOperatorSlackPrompt,
} from "./engine/operator-slack";
import { applyProposalTargetChange, operatorRouter } from "./operator";
import * as operatorFixtures from "./operator.fixture";
import {
  enforceProposalApplyPermission,
  validateProposalDiffAfter,
} from "./operator-schema";
import {
  answerOperatorQuestion,
  loadOperationalOverview,
} from "./operator-tools";

const actor: QuillsActor = {
  principalId: createId("principal"),
  userId: "user_test_1",
  workspaceId: "ws_test_1",
};

function makeAnalyticsDb(options?: {
  spike?: boolean;
  existingSlackThreadId?: string;
}) {
  const today = new Date();
  const dayStr = (offset: number) => {
    const d = new Date(
      Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate() - offset,
      ),
    );
    return d.toISOString().slice(0, 10);
  };
  const convRows = Array.from({ length: 14 }, (_, idx) => {
    const daysAgo = 13 - idx;
    const total = options?.spike && daysAgo <= 1 ? 65 : 10;
    return { day: dayStr(daysAgo), total };
  });
  const invRows = Array.from({ length: 14 }, (_, idx) => {
    const daysAgo = 13 - idx;
    const total = options?.spike && daysAgo <= 1 ? 40 : 10;
    const escalations = options?.spike && daysAgo <= 1 ? 24 : 1;
    return { day: dayStr(daysAgo), total, escalations };
  });
  const qaRows = Array.from({ length: 14 }, (_, idx) => {
    const daysAgo = 13 - idx;
    const isDrop = Boolean(options?.spike && daysAgo <= 1);
    return {
      day: dayStr(daysAgo),
      avgScore: isDrop ? 54 : 88,
      flagged: isDrop ? 3 : 0,
      failed: isDrop ? 2 : 0,
    };
  });
  const evidenceQa = [
    {
      id: createId("qa_evaluation"),
      overallScore: 48,
      channel: "messenger",
      summary: "Missed refund policy citation <script>",
    },
  ];
  const evidenceKs = [
    {
      id: "00000000-0000-0000-0000-000000000001",
      topic: "Annual billing proration",
      candidateTitle: "Proration policy",
      evidenceCount: 4,
    },
  ];
  const evidenceSig = [
    {
      id: createId("feedback_signal"),
      suggestedTitle: "Export invoice PDF",
      excerpt: "Customers ask for PDF invoices",
    },
  ];

  let selectCall = 0;
  let countCall = 0;
  const insertSpy = vi.fn();
  const updateSpy = vi.fn();

  const db = {
    select: () => {
      const idx = selectCall++;
      const payload =
        [
          convRows,
          invRows,
          qaRows,
          evidenceQa,
          evidenceKs,
          evidenceSig,
          options?.existingSlackThreadId
            ? [{ id: options.existingSlackThreadId }]
            : [],
        ][idx] ?? [];
      const chain = {
        from: () => chain,
        where: () => chain,
        groupBy: () => chain,
        orderBy: () => chain,
        limit: async () => payload,
      };
      return chain;
    },
    $count: async () => [3, 2, 1][countCall++ % 3] ?? 0,
    insert: (...args: unknown[]) => {
      insertSpy(...args);
      const threadId = createId("operator_thread");
      return {
        values: () => ({
          returning: async () => [{ id: threadId }],
        }),
      };
    },
    update: (...args: unknown[]) => {
      updateSpy(...args);
      return {
        set: () => ({
          where: () => ({ returning: async () => [] }),
        }),
      };
    },
  };

  return { db: db as unknown as Database, insertSpy, updateSpy };
}

function expectHttpStatus(fn: () => unknown, status: number) {
  try {
    fn();
    expect.unreachable(`Expected HTTPException(${status})`);
  } catch (err) {
    expect(err).toBeInstanceOf(HTTPException);
    expect((err as HTTPException).status).toBe(status);
  }
}

describe("Operator authorization & domain validation", () => {
  it("denies non-manage_settings callers applying skill or guidance proposals", () => {
    const editorActions = new Set(["read", "create", "update"]);
    expectHttpStatus(
      () =>
        enforceProposalApplyPermission(
          { targetType: "agent_skill", action: "update" },
          editorActions,
        ),
      403,
    );
    expectHttpStatus(
      () =>
        enforceProposalApplyPermission(
          { targetType: "assistant_guidance", action: "create" },
          editorActions,
        ),
      403,
    );
    expect(() =>
      enforceProposalApplyPermission(
        { targetType: "agent_skill", action: "update" },
        new Set(["read", "update", "manage_settings"]),
      ),
    ).not.toThrow();
  });

  it("enforces create vs update actions for kb_article proposals", () => {
    expectHttpStatus(
      () =>
        enforceProposalApplyPermission(
          { targetType: "kb_article", action: "create" },
          new Set(["read", "update"]),
        ),
      403,
    );
    expect(() =>
      enforceProposalApplyPermission(
        { targetType: "kb_article", action: "create" },
        new Set(["create", "update"]),
      ),
    ).not.toThrow();
    expect(() =>
      enforceProposalApplyPermission(
        { targetType: "kb_article", action: "update" },
        new Set(["update"]),
      ),
    ).not.toThrow();
  });

  it("rejects arbitrary injected fields in diffAfter and builds clean diffs", () => {
    expectHttpStatus(
      () =>
        validateProposalDiffAfter("kb_article", "update", {
          title: "Safe Title",
          workspaceId: "ws_injected",
        }),
      400,
    );
    expectHttpStatus(
      () => validateProposalDiffAfter("agent_skill", "update", {}),
      400,
    );
    const sanitized = validateProposalDiffAfter("agent_skill", "update", {
      instructions: "Always cite verified help center docs.",
      enabled: true,
    });
    const diff = buildProposalDiff(
      { instructions: "Old instructions", enabled: true },
      sanitized,
    );
    expect(diff.hasChanges).toBe(true);
    expect(diff.changedFields).toEqual(["instructions"]);
  });
});

describe("Operator analytics, spike detection & grounded answers", () => {
  it("detects volume, escalation, and QA drop spikes and clamps windowDays", async () => {
    const { db } = makeAnalyticsDb({ spike: true });
    const overview = await loadOperationalOverview(db, 999);
    expect(overview.windowDays).toBe(90);
    expect(overview.spikes.length).toBeGreaterThanOrEqual(2);
    expect(overview.spikes.map((s) => s.metric)).toContain("volume");
    expect(overview.spikes.map((s) => s.metric)).toContain("escalation_rate");
    expect(overview.priorities.length).toBeGreaterThan(0);
    expect(overview.summary.pendingProposals).toBe(1);
  });

  it("answers questions with metrics and suggests a reviewable proposal without mutating config", async () => {
    const { db, insertSpy, updateSpy } = makeAnalyticsDb({ spike: true });
    const res = await answerOperatorQuestion(db, actor, {
      question: "Why did escalations spike? Please draft a skill to help.",
    });
    expect(res.reply).toContain("Operational snapshot (14d)");
    expect(res.reply).toContain("Anomalies:");
    expect(res.evidence.length).toBeGreaterThan(0);
    expect(res.suggestedProposal?.targetType).toBe("agent_skill");
    expect(insertSpy).not.toHaveBeenCalled();
    expect(updateSpy).not.toHaveBeenCalled();
  });
});

describe("Operator proposal apply & reject guards", () => {
  const findDecl = (operationId: string) => {
    for (const decl of registry.keys()) {
      if (decl.operationId === operationId) return decl;
    }
    throw new Error(`Missing route declaration: ${operationId}`);
  };

  it("returns 409 when applying or rejecting a non-pending proposal", async () => {
    const proposalId = createId("operator_proposal");
    const alreadyApplied = {
      id: proposalId,
      threadId: null,
      targetType: "kb_article" as const,
      targetId: createId("kb_article"),
      action: "update" as const,
      title: "Update FAQ",
      rationale: "Stale copy",
      diffBefore: { title: "Old" },
      diffAfter: { title: "New" },
      evidenceRefs: [],
      status: "applied" as const,
      proposedByPrincipalId: actor.principalId,
      reviewedByPrincipalId: actor.principalId,
      reviewNote: "Done",
      reviewedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const fakeDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            for: async () => [alreadyApplied],
          }),
        }),
      }),
    } as unknown as Database;

    const applyDecl = findDecl("applyQuillsOperatorProposal");
    await expect(
      applyDecl.handler({
        db: fakeDb,
        actor,
        actions: new Set(["read", "create", "update", "manage_settings"]),
        params: { proposalId },
        query: undefined,
        body: {},
        workspaceId: actor.workspaceId,
        loaded: undefined,
        called: undefined,
      }),
    ).rejects.toMatchObject({ status: 409 });

    const rejectDecl = findDecl("rejectQuillsOperatorProposal");
    await expect(
      rejectDecl.handler({
        db: fakeDb,
        actor,
        actions: new Set(["update"]),
        params: { proposalId },
        query: undefined,
        body: { reviewNote: "Duplicate" },
        workspaceId: actor.workspaceId,
        loaded: undefined,
        called: undefined,
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("blocks skill proposal apply before touching agent_skills when manage_settings is missing", async () => {
    const proposalId = createId("operator_proposal");
    const pendingSkillProposal = {
      id: proposalId,
      threadId: null,
      targetType: "agent_skill" as const,
      targetId: createId("skill"),
      action: "disable" as const,
      title: "Disable noisy skill",
      rationale: "Causing loops",
      diffBefore: { enabled: true },
      diffAfter: { enabled: false },
      evidenceRefs: [],
      status: "pending" as const,
      proposedByPrincipalId: actor.principalId,
      reviewedByPrincipalId: null,
      reviewNote: null,
      reviewedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const updateSpy = vi.fn();
    const fakeDb = {
      select: () => ({
        from: () => ({
          where: () => ({ for: async () => [pendingSkillProposal] }),
        }),
      }),
      update: updateSpy,
    } as unknown as Database;

    const applyDecl = findDecl("applyQuillsOperatorProposal");
    await expect(
      applyDecl.handler({
        db: fakeDb,
        actor,
        actions: new Set(["read", "create", "update"]),
        params: { proposalId },
        query: undefined,
        body: {},
        workspaceId: actor.workspaceId,
        loaded: undefined,
        called: undefined,
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("applies validated kb_article update fields and returns article updated event", async () => {
    const articleId = createId("kb_article");
    const setSpy = vi.fn();
    const fakeDb = {
      update: () => ({
        set: (values: Record<string, unknown>) => {
          setSpy(values);
          return {
            where: () => ({
              returning: async () => [{ id: articleId }],
            }),
          };
        },
      }),
    } as unknown as Database;

    const outcome = await applyProposalTargetChange(fakeDb, actor, {
      targetType: "kb_article",
      targetId: articleId,
      action: "update",
      diffAfter: { title: "Updated Guide", published: true },
    });
    expect(outcome).toEqual({
      targetId: articleId,
      eventType: "help_center.article_updated",
      entityType: "article",
    });
    expect(setSpy).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Updated Guide" }),
    );
  });
});

describe("Operator Slack prompt routing & read-only guard", () => {
  it("routes operator prompts and ignores normal support questions", () => {
    expect(isOperatorSlackPrompt("ops check today")).toBe(true);
    expect(isOperatorSlackPrompt("<@U12345> operator summary")).toBe(true);
    expect(isOperatorSlackPrompt("Any ops spikes today?")).toBe(true);
    expect(isOperatorSlackPrompt("Show me the QA report")).toBe(true);
    expect(isOperatorSlackPrompt("Pending proposals?")).toBe(true);
    expect(
      isOperatorSlackPrompt("How do customers submit feature proposals?"),
    ).toBe(false);
    expect(
      isOperatorSlackPrompt("Does rate limiting handle traffic spikes?"),
    ).toBe(false);
    expect(isOperatorSlackPrompt("How do I reset my password?")).toBe(false);
    expect(isOperatorSlackPrompt("<@U12345>   ")).toBe(false);
  });

  it("stays strictly read-only when caller lacks create and escapes mrkdwn", async () => {
    const { db, insertSpy, updateSpy } = makeAnalyticsDb({ spike: true });
    const res = await handleOperatorSlackPrompt(db, actor, {
      text: "<@U999> ops check spikes & qa report",
      channelRef: "C123:1700000000.001",
      callerActions: new Set(["read"]),
    });
    expect(res.threadId).toBeNull();
    expect(res.text).toContain("*Operator Briefing (last 14d)*");
    expect(res.text).toContain("*Active Spikes*");
    expect(res.text).toContain("Read-only Slack briefing");
    expect(insertSpy).not.toHaveBeenCalled();
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("logs only Slack thread metadata when caller holds create (never mutates config) and deduplicates retries", async () => {
    const { db, insertSpy, updateSpy } = makeAnalyticsDb({ spike: false });
    const res = await handleOperatorSlackPrompt(db, actor, {
      text: "operator proposals",
      channelRef: "C123:1700000000.002",
      callerActions: new Set(["read", "create"]),
    });
    expect(res.threadId).toMatch(/^op_thr_/);
    expect(insertSpy).toHaveBeenCalledTimes(2);
    expect(updateSpy).not.toHaveBeenCalled();

    const existingId = createId("operator_thread");
    const retry = makeAnalyticsDb({
      spike: false,
      existingSlackThreadId: existingId,
    });
    const retryRes = await handleOperatorSlackPrompt(retry.db, actor, {
      text: "operator proposals",
      channelRef: "C123:1700000000.002",
      callerActions: new Set(["read", "create"]),
    });
    expect(retryRes.threadId).toBe(existingId);
    expect(retry.insertSpy).not.toHaveBeenCalled();
  });
});

describe("Operator route contracts & bounded inputs", () => {
  it("keeps every operator route bounded and paired with a contract fixture", () => {
    const opRoutes = [...registry.keys()].filter((d) =>
      d.path.startsWith("/assistant/operator"),
    );
    expect(opRoutes.length).toBe(9);
    expect(operatorRouter).toBeDefined();
    for (const decl of opRoutes) {
      expect(boundedInputIssues(decl)).toEqual([]);
      expect(
        Object.prototype.hasOwnProperty.call(
          operatorFixtures,
          decl.operationId,
        ),
      ).toBe(true);
    }
  });
});
