import { describe, expect, it } from "vite-plus/test";
import {
  buildPrioritySeed,
  formatDiffValue,
  formatTimestamp,
  OPERATOR_EVIDENCE_KIND_KEY,
  OPERATOR_WINDOW_KEY,
  parseEvidenceRefs,
  seedFromSuggestedProposal,
} from "./operator-types";

describe("operator-types", () => {
  it("parses valid evidence refs and ignores malformed entries", () => {
    const refs = parseEvidenceRefs([
      { kind: "spike", id: "sp_1", label: "Volume spike", detail: "+40%" },
      { kind: "invalid_kind", id: "x", label: "bad" },
      { kind: "conversation", id: "", label: "missing id" },
    ]);
    expect(refs).toEqual([
      { kind: "spike", id: "sp_1", label: "Volume spike", detail: "+40%" },
    ]);
  });

  it("builds proposal draft seeds from suggestions and priorities", () => {
    const fromSuggestion = seedFromSuggestedProposal(
      {
        targetType: "kb_article",
        action: "create",
        title: "Add refund guide",
        rationale: "Reduces escalations",
        diffAfter: { title: "Refunds", content: "Policy text" },
        evidenceRefs: [{ kind: "spike", id: "sp_1", label: "Escalations" }],
      },
      "th_1",
    );
    expect(fromSuggestion.threadId).toBe("th_1");
    expect(fromSuggestion.evidenceRefs).toHaveLength(1);

    const fromPriority = buildPrioritySeed({
      id: "pr_1",
      category: "knowledge_gap",
      severity: "warning",
      score: 70,
      title: "Billing FAQ gap",
      summary: "Customers ask about invoices",
      evidenceCount: 4,
      suggestedTarget: "agent_skill",
      suggestedAction: "create",
    });
    expect(fromPriority.targetType).toBe("agent_skill");
    expect(fromPriority.diffAfter).toMatchObject({ name: "Billing FAQ gap" });
  });

  it("formats timestamps, diff values, and static translation keys", () => {
    expect(formatDiffValue(null, "—")).toBe("—");
    expect(formatDiffValue(true, "—")).toBe("true");
    expect(formatDiffValue({ a: 1 }, "—")).toBe('{"a":1}');
    expect(formatTimestamp("bad")).toBe("bad");
    expect(formatTimestamp("2026-01-01T00:00:00.000Z")).not.toBe("");
    expect(OPERATOR_WINDOW_KEY[14]).toBe("operator.window.14d");
    expect(OPERATOR_EVIDENCE_KIND_KEY.spike).toBe(
      "operator.evidence.kind.spike",
    );
  });
});
