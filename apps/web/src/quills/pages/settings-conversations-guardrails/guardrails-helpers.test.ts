import { describe, expect, it } from "vite-plus/test";
import { createAssistantDeclineTopicFixture } from "../../api/team/create-assistant-decline-topic.fixture";
import { createGuidanceRuleFixture } from "../../api/team/create-guidance-rule.fixture";
import {
  DECLINE_POLICY_LABEL_KEYS,
  hasShortDeclineExamples,
  initialDeclineTopicDraft,
  initialGuidanceRuleDraft,
  parseDeclineExamples,
  swapGuidanceRuleIds,
} from "./guardrails-helpers";

describe("guardrails-helpers", () => {
  it("maps decline policies to static i18n keys", () => {
    expect(DECLINE_POLICY_LABEL_KEYS).toEqual({
      quote_only: "ai-studio.guardrails.decline.policies.quote_only",
      always_handoff: "ai-studio.guardrails.decline.policies.always_handoff",
    });
  });

  it("parses newline and comma separated examples with 3-char minimum and count limits", () => {
    expect(
      parseDeclineExamples("refund, a, ab\n  money back  \n\ncancel order"),
    ).toEqual(["refund", "money back", "cancel order"]);

    expect(hasShortDeclineExamples("refund\nab")).toBe(true);
    expect(hasShortDeclineExamples("refund\nabc")).toBe(false);
    expect(hasShortDeclineExamples("")).toBe(false);

    const thirty = Array.from({ length: 30 }, (_, i) => `phrase ${i}`).join(
      "\n",
    );
    expect(parseDeclineExamples(thirty)).toHaveLength(25);
  });

  it("builds initial drafts for creating and editing decline topics", () => {
    expect(initialDeclineTopicDraft(null)).toEqual({
      slug: "",
      label: "",
      policy: "quote_only",
      examplesText: "",
      enabled: true,
    });

    const topic = createAssistantDeclineTopicFixture.ok({
      slug: "refunds",
      label: "Refunds",
      policy: "always_handoff",
      examples: ["refund", "chargeback"],
      enabled: false,
    });
    expect(initialDeclineTopicDraft(topic)).toEqual({
      slug: "refunds",
      label: "Refunds",
      policy: "always_handoff",
      examplesText: "refund\nchargeback",
      enabled: false,
    });
  });

  it("builds initial drafts for creating and editing guidance rules", () => {
    expect(initialGuidanceRuleDraft(null)).toEqual({
      name: "",
      agent: "agent",
      appliesWhen: "",
      instruction: "",
      enabled: true,
    });

    const rule = createGuidanceRuleFixture.ok({
      name: "Billing tone",
      agent: "copilot",
      appliesWhen: "invoice questions",
      instruction: "Stay empathetic.",
      enabled: false,
    });
    expect(initialGuidanceRuleDraft(rule)).toEqual({
      name: "Billing tone",
      agent: "copilot",
      appliesWhen: "invoice questions",
      instruction: "Stay empathetic.",
      enabled: false,
    });
  });

  it("swaps guidance rule IDs across filtered lists and guards boundaries", () => {
    const r1 = createGuidanceRuleFixture.ok({ id: "rule_1", agent: "agent" });
    const r2 = createGuidanceRuleFixture.ok({ id: "rule_2", agent: "copilot" });
    const r3 = createGuidanceRuleFixture.ok({ id: "rule_3", agent: "agent" });

    expect(swapGuidanceRuleIds([r1, r2, r3], [r1, r3], "rule_3", "up")).toEqual(
      ["rule_3", "rule_2", "rule_1"],
    );
    expect(
      swapGuidanceRuleIds([r1, r2, r3], [r1, r3], "rule_1", "down"),
    ).toEqual(["rule_3", "rule_2", "rule_1"]);
    expect(swapGuidanceRuleIds([r1, r2, r3], [r1, r3], "rule_1", "up")).toBe(
      null,
    );
    expect(swapGuidanceRuleIds([r1, r2, r3], [r1, r3], "rule_3", "down")).toBe(
      null,
    );
    expect(
      swapGuidanceRuleIds([r1, r2, r3], [r1, r3], "missing", "up"),
    ).toBeNull();
  });
  it("swaps dropped rules while leaving the hidden agent positions alone", () => {
    const rules = ["one", "hidden", "two", "three"].map((id) =>
      createGuidanceRuleFixture.ok({ id }),
    );
    const visible = rules.filter((item) => item.id !== "hidden");
    expect(swapGuidanceRuleIds(rules, visible, "one", 2)).toEqual([
      "three",
      "hidden",
      "two",
      "one",
    ]);
    expect(swapGuidanceRuleIds(rules, visible, "one", 0)).toBeNull();
    expect(swapGuidanceRuleIds(rules, visible, "foreign", 1)).toBeNull();
  });
});
