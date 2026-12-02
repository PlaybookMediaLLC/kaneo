// Zod schemas, with their OpenAPI metadata, shared by the assistant guidance-rule routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { responseTimestamp, z } from "../../openapi";

export const AGENTS = ["agent", "copilot"] as const;
export const MAX_RULES = 100;
export const params = z.object({
  ruleId: flexibleToTypeIdSchema("assistant_guidance").openapi({
    description: "ID of the guidance rule, as a TypeID or UUID",
    example: "assistant_guidance_01m8rxzh33enbtnx9e5cnyvav0",
  }),
});
const agentDescription =
  "The assistant that follows the rule: `agent` (the customer agent) or `copilot` (the teammate copilot)";
export const ruleSchema = z.object({
  id: z.string().openapi({
    description: "ID of the guidance rule",
    example: "assistant_guidance_01m8rxzh33enbtnx9e5cnyvav0",
  }),
  name: z.string().openapi({
    description: "Short name, also shown to the model with the instruction",
    example: "Tone for billing questions",
  }),
  appliesWhen: z.string().nullable().openapi({
    description:
      "Condition, in plain language, under which the model should apply the instruction. Null: the instruction always applies.",
    example: "the customer asks about an invoice",
  }),
  instruction: z.string().openapi({
    description: "What the assistant should do, added to its system prompt",
    example: "Link the billing settings page and offer to resend the invoice.",
  }),
  agent: z
    .enum(AGENTS)
    .openapi({ description: agentDescription, example: "agent" }),
  enabled: z.boolean().openapi({
    description: "Whether the rule is added to the assistant's prompt",
    example: true,
  }),
  priority: z.number().openapi({
    description:
      "Run order: lower numbers come first. Set by creation order and by reordering.",
    example: 0,
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the rule was created",
    example: "2026-11-02T09:30:00.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description: "When the rule was last changed",
    example: "2026-11-30T14:05:00.000Z",
  }),
});
export const fields = {
  name: z.string().trim().min(1).max(80).openapi({
    description: "Short name, also shown to the model with the instruction",
    example: "Tone for billing questions",
  }),
  appliesWhen: z.string().trim().min(1).max(500).nullable().openapi({
    description:
      "Condition, in plain language, under which the model should apply the instruction. Null: the instruction always applies.",
    example: "the customer asks about an invoice",
  }),
  instruction: z.string().trim().min(1).max(1000).openapi({
    description: "What the assistant should do, added to its system prompt",
    example: "Link the billing settings page and offer to resend the invoice.",
  }),
  agent: z
    .enum(AGENTS)
    .openapi({ description: agentDescription, example: "agent" }),
  enabled: z.boolean().openapi({
    description: "Whether the rule is added to the assistant's prompt",
    example: true,
  }),
};
