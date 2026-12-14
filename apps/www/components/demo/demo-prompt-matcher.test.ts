import { describe, expect, it } from "vite-plus/test";
import { matchDemoPrompt } from "./demo-prompt-matcher";

const baseContext = {
  channel: "widget" as const,
  useCase: "saas" as const,
  brandName: "Albus",
};

describe("matchDemoPrompt", () => {
  it("short-circuits explicit human requests with 0 LLM calls", () => {
    const result = matchDemoPrompt(
      "Can I talk to a human support engineer?",
      baseContext,
    );
    expect(result.outcome).toBe("escalated");
    expect(result.badge).toContain("Human request");
    expect(result.turns.some((t) => t.role === "team")).toBe(true);
  });

  it("enforces decline policy on billing and refund prompts", () => {
    const result = matchDemoPrompt(
      "Please refund an extra seat on my invoice",
      baseContext,
    );
    expect(result.outcome).toBe("escalated");
    expect(result.badge).toContain("Decline Policy");
    expect(result.guardrail).toContain("always_handoff");
  });

  it("returns grounded cited replies for SSO, webhooks, and omnichannel prompts", () => {
    const sso = matchDemoPrompt("Our SSO callback keeps looping", baseContext);
    expect(sso.outcome).toBe("grounded");
    expect(sso.turns.some((t) => t.citation)).toBe(true);

    const voice = matchDemoPrompt(
      "Do you support Twilio Voice AI and WhatsApp?",
      baseContext,
    );
    expect(voice.outcome).toBe("grounded");
    expect(voice.turns[1]?.body).toContain("Twilio");
  });

  it("triggers the hard retrieval gate instead of hallucinating on unknown topics", () => {
    const unknown = matchDemoPrompt(
      "What is the secret launch date for Project Quantum Toaster?",
      baseContext,
    );
    expect(unknown.outcome).toBe("escalated");
    expect(unknown.badge).toContain("Hard Retrieval Gate");
  });
});
