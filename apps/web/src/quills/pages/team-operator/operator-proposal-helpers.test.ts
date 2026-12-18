import { describe, expect, it } from "vite-plus/test";
import {
  buildInitialProposalForm,
  buildProposalDiffAfter,
  getTargetIdPlaceholder,
  isProposalFormValid,
  resolveProposalErrorKey,
} from "./operator-proposal-helpers";

describe("operator-proposal-helpers", () => {
  it("builds initial form state and validates required create/update fields", () => {
    const blank = buildInitialProposalForm(null);
    expect(isProposalFormValid(blank)).toBe(false);

    const validKb = {
      ...blank,
      title: "Add refund article",
      rationale: "Addresses spike",
      kbTitle: "Refund Policy",
      kbContent: "Full markdown content",
    };
    expect(isProposalFormValid(validKb)).toBe(true);
    expect(buildProposalDiffAfter(validKb)).toEqual({
      title: "Refund Policy",
      content: "Full markdown content",
      published: true,
    });

    const disableSkill = {
      ...blank,
      targetType: "agent_skill" as const,
      action: "disable" as const,
      targetId: "skill_1",
      title: "Disable legacy skill",
      rationale: "Deprecated",
    };
    expect(isProposalFormValid(disableSkill)).toBe(true);
    expect(buildProposalDiffAfter(disableSkill)).toEqual({ enabled: false });
  });

  it("maps placeholders and portal problem errors by target type", () => {
    expect(getTargetIdPlaceholder("kb_article")).toBe("article_01...");
    expect(getTargetIdPlaceholder("agent_skill")).toBe("skill_01...");
    expect(getTargetIdPlaceholder("assistant_guidance")).toBe(
      "assistant_guidance_01...",
    );

    expect(resolveProposalErrorKey({ kind: "noAccess" }, "kb_article")).toBe(
      "operator.proposals.errors.noAccessKb",
    );
    expect(resolveProposalErrorKey({ kind: "noAccess" }, "agent_skill")).toBe(
      "operator.proposals.errors.noAccessSettings",
    );
    expect(resolveProposalErrorKey({ kind: "conflict" })).toBe(
      "operator.proposals.errors.conflict",
    );
    expect(resolveProposalErrorKey({ kind: "notFound" })).toBe(
      "operator.proposals.errors.notFound",
    );
    expect(resolveProposalErrorKey({ kind: "invalid" })).toBe(
      "operator.proposals.errors.invalid",
    );
    expect(resolveProposalErrorKey({ kind: "failed" })).toBe(
      "operator.proposals.errors.generic",
    );
  });
});
