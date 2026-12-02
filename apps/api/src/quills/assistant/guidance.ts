import { asc, eq, inArray, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { assistantGuidanceRules } from "../../database/quills/schema/assistant-guidance";
import { checkOrder, positionCase } from "../feedback/id-sets";
import { someField } from "../feedback/schemas";
import { defineQuillsRoute, type Database } from "../framework/define-route";

// Guidance rules steer how one agent answers: the customer agent or the copilot.

const AGENTS = ["agent", "copilot"] as const;
const MAX_RULES = 100;
const params = z.object({
  ruleId: flexibleToTypeIdSchema("assistant_guidance").openapi({
    description: "ID of the guidance rule, as a TypeID or UUID",
    example: "assistant_guidance_01m8rxzh33enbtnx9e5cnyvav0",
  }),
});
const notFound = () =>
  new HTTPException(404, { message: "Guidance rule not found" });
const agentDescription =
  "The assistant that follows the rule: `agent` (the customer agent) or `copilot` (the teammate copilot)";
const ruleSchema = z.object({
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
const columns = {
  id: assistantGuidanceRules.id,
  name: assistantGuidanceRules.name,
  appliesWhen: assistantGuidanceRules.appliesWhen,
  instruction: assistantGuidanceRules.instruction,
  agent: assistantGuidanceRules.agent,
  enabled: assistantGuidanceRules.enabled,
  priority: assistantGuidanceRules.priority,
  createdAt: assistantGuidanceRules.createdAt,
  updatedAt: assistantGuidanceRules.updatedAt,
};
const fields = {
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
const errors = { 404: "No guidance rule with this ID exists in the workspace" };
type RuleId = z.output<typeof params>["ruleId"];
const view = (row: typeof assistantGuidanceRules.$inferSelect) => ({
  ...row,
  agent: row.agent as (typeof AGENTS)[number],
});

const listRules = defineQuillsRoute({
  method: "get",
  path: "/assistant/guidance-rules",
  operationId: "listQuillsGuidanceRules",
  summary: "List the assistant guidance rules",
  description:
    "Lists the guidance rules that steer the customer agent and the copilot, in run order (lower priority first, then oldest first), at most 100. Each assistant's prompt carries its first 20 enabled rules. Requires the `manage_settings` permission.",
  action: "manage_settings",
  query: z.object({
    agent: z.enum(AGENTS).optional().openapi({
      description:
        "Only rules for this assistant: `agent` (customer agent) or `copilot`. Omit for both.",
      example: "copilot",
    }),
  }),
  response: z.object({
    items: z
      .array(ruleSchema)
      .openapi({ description: "The rules, in run order" }),
  }),
  responseDescription: "The guidance rules",
  handler: async ({ db, query }) => ({
    items: (
      await db
        .select(columns)
        .from(assistantGuidanceRules)
        .where(query.agent && eq(assistantGuidanceRules.agent, query.agent))
        .orderBy(asc(assistantGuidanceRules.priority), asc(columns.createdAt))
        .limit(MAX_RULES)
    ).map((row) => view(row as never)),
  }),
});

const createRule = defineQuillsRoute({
  method: "post",
  path: "/assistant/guidance-rules",
  operationId: "createQuillsGuidanceRule",
  summary: "Create an assistant guidance rule",
  description: `Creates a guidance rule that is added to the chosen assistant's system prompt from its next answer. A new rule runs last. A workspace has at most ${MAX_RULES} rules. Records an \`assistant_guidance.created\` event. Requires the \`manage_settings\` permission.`,
  action: "manage_settings",
  body: z.object({
    ...fields,
    appliesWhen: fields.appliesWhen.default(null).openapi({
      description:
        "Condition, in plain language, under which the model should apply the instruction. Null or omitted: the instruction always applies.",
    }),
    enabled: fields.enabled.default(true).openapi({
      description:
        "Whether the rule is added to the assistant's prompt. Defaults to true.",
    }),
  }),
  response: ruleSchema,
  responseDescription: "The new rule",
  errors: { 409: `The workspace already has ${MAX_RULES} guidance rules` },
  event: (_input, rule) => ({
    type: "assistant_guidance.created",
    entityType: "assistant_guidance",
    entityId: rule.id,
  }),
  handler: async ({ db, actor, body }) => {
    const [stats] = await db
      .select({
        n: sql<number>`count(*)::int`,
        last: sql<number>`coalesce(max(${assistantGuidanceRules.priority}), -1)::int`,
      })
      .from(assistantGuidanceRules);
    if (stats!.n >= MAX_RULES)
      throw new HTTPException(409, {
        message: `A workspace has at most ${MAX_RULES} rules`,
      });
    const [row] = await db
      .insert(assistantGuidanceRules)
      .values({
        name: body.name,
        appliesWhen: body.appliesWhen,
        instruction: body.instruction,
        agent: body.agent,
        enabled: body.enabled,
        priority: stats!.last + 1,
        createdById: actor.principalId,
      })
      .returning(columns);
    return view(row as never);
  },
});

async function findRule(db: Database, id: RuleId) {
  const [row] = await db
    .select(columns)
    .from(assistantGuidanceRules)
    .where(eq(assistantGuidanceRules.id, id))
    .for("update");
  if (!row) throw notFound();
  return row;
}

const updateRule = defineQuillsRoute({
  method: "patch",
  path: "/assistant/guidance-rules/{ruleId}",
  operationId: "updateQuillsGuidanceRule",
  summary: "Update an assistant guidance rule",
  description:
    "Changes the fields that the request sends and keeps the others; the run order does not change. Records an `assistant_guidance.updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  body: z
    .object({
      name: fields.name
        .optional()
        .openapi({ description: "New name. Omit to keep it." }),
      appliesWhen: fields.appliesWhen.optional().openapi({
        description:
          "New condition. Null makes the instruction always apply; omit to keep the current condition.",
      }),
      instruction: fields.instruction.optional().openapi({
        description: "New instruction. Omit to keep it.",
      }),
      agent: fields.agent.optional().openapi({
        description:
          "Move the rule to another assistant: `agent` or `copilot`. Omit to keep it.",
      }),
      enabled: fields.enabled.optional().openapi({
        description: "false takes the rule out of the prompt. Omit to keep it.",
      }),
    })
    .refine(someField, {
      message: "Change at least one field",
    }),
  response: ruleSchema,
  responseDescription: "The updated rule",
  errors,
  event: ({ params }) => ({
    type: "assistant_guidance.updated",
    entityType: "assistant_guidance",
    entityId: params.ruleId,
  }),
  handler: async ({ db, params, body }) => {
    await findRule(db, params.ruleId);
    const [row] = await db
      .update(assistantGuidanceRules)
      .set({
        name: body.name,
        appliesWhen: body.appliesWhen,
        instruction: body.instruction,
        agent: body.agent,
        enabled: body.enabled,
        updatedAt: new Date(),
      })
      .where(eq(assistantGuidanceRules.id, params.ruleId))
      .returning(columns);
    return view(row as never);
  },
});

const deleteRule = defineQuillsRoute({
  method: "delete",
  path: "/assistant/guidance-rules/{ruleId}",
  operationId: "deleteQuillsGuidanceRule",
  summary: "Delete an assistant guidance rule",
  description:
    "Permanently deletes a guidance rule. Records an `assistant_guidance.deleted` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted rule",
      example: "assistant_guidance_01m8rxzh33enbtnx9e5cnyvav0",
    }),
  }),
  responseDescription: "The deleted rule's ID",
  errors,
  event: ({ params }) => ({
    type: "assistant_guidance.deleted",
    entityType: "assistant_guidance",
    entityId: params.ruleId,
  }),
  handler: async ({ db, params }) => {
    await findRule(db, params.ruleId);
    await db
      .delete(assistantGuidanceRules)
      .where(eq(assistantGuidanceRules.id, params.ruleId));
    return { id: params.ruleId };
  },
});

const reorderRules = defineQuillsRoute({
  method: "put",
  path: "/assistant/guidance-rules/order",
  operationId: "reorderQuillsGuidanceRules",
  summary: "Reorder the assistant guidance rules",
  description:
    "Sets the run order of all guidance rules, for both assistants. Send every rule's ID once, in run order; the position in the list becomes the priority. A missing, unknown or repeated ID answers 409, 404 or 400 and changes nothing. Records an `assistant_guidance.reordered` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    ruleIds: z
      .array(flexibleToTypeIdSchema("assistant_guidance"))
      .min(1)
      .max(MAX_RULES)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Each ID can appear only once",
      })
      .openapi({
        description:
          "Every guidance rule ID of the workspace, each once, in the new run order",
        example: [
          "assistant_guidance_01m8rxzh33enbtnx9e5cnyvav0",
          "assistant_guidance_01m8rxfrbhfzr9r85kz3w8x1qa",
        ],
      }),
  }),
  response: z.object({
    items: z
      .array(ruleSchema)
      .openapi({ description: "The rules, in their new run order" }),
  }),
  responseDescription: "The rules in their new order",
  errors: {
    404: "An ID does not match a guidance rule of this workspace",
    409: "The list does not contain every guidance rule of the workspace",
  },
  event: () => ({
    type: "assistant_guidance.reordered",
    entityType: "assistant_guidance",
    entityId: "order",
  }),
  handler: async ({ db, body }) => {
    const all = await db
      .select({ id: assistantGuidanceRules.id })
      .from(assistantGuidanceRules)
      .for("update");
    checkOrder(
      body.ruleIds,
      all.map((row) => row.id),
    );
    await db
      .update(assistantGuidanceRules)
      .set({ priority: positionCase(assistantGuidanceRules.id, body.ruleIds) })
      .where(inArray(assistantGuidanceRules.id, body.ruleIds));
    return {
      items: (
        await db
          .select(columns)
          .from(assistantGuidanceRules)
          .where(inArray(assistantGuidanceRules.id, body.ruleIds))
          .orderBy(asc(assistantGuidanceRules.priority))
      ).map((row) => view(row as never)),
    };
  },
});

const ruleStats = defineQuillsRoute({
  method: "get",
  path: "/assistant/guidance-rules/stats",
  operationId: "getQuillsGuidanceRuleStats",
  summary: "Get how often each guidance rule was applied",
  description:
    "Counts, for each existing rule, the assistant answers of the last 90 days whose prompt carried the rule, from the AI usage log. Sorted in run order, at most 100. A rule in the prompt was available to the model; the count does not tell whether the model followed it. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    items: z
      .array(
        z.object({
          ruleId: z.string().openapi({
            description: "ID of the guidance rule",
            example: "assistant_guidance_01m8rxzh33enbtnx9e5cnyvav0",
          }),
          appliedCount: z.number().openapi({
            description:
              "Assistant answers in the last 90 days whose prompt carried the rule",
            example: 37,
          }),
          lastAppliedAt: nullableResponseTimestamp.openapi({
            description:
              "When the rule was last carried in a prompt, within the last 90 days. Null when it was not.",
            example: "2026-11-30T14:05:00.000Z",
          }),
        }),
      )
      .openapi({ description: "One entry per existing rule, in run order" }),
  }),
  responseDescription: "One entry per existing rule",
  handler: async ({ db }) => {
    const { rows } = await db.execute<{
      id: string;
      n: number;
      last: string;
    }>(
      sql`SELECT rule.value AS id, count(DISTINCT coalesce(u.metadata->>'runId', u.id::text))::int AS n, max(u.created_at)::text AS last
        FROM quills.ai_usage_log u, jsonb_array_elements_text(u.metadata->'guidanceRuleIds') AS rule
        WHERE u.metadata ? 'guidanceRuleIds' AND u.created_at > now() - interval '90 days'
        GROUP BY rule.value`,
    );
    const applied = new Map(rows.map((row) => [row.id, row]));
    const rules = await db
      .select({ id: assistantGuidanceRules.id })
      .from(assistantGuidanceRules)
      .orderBy(asc(assistantGuidanceRules.priority))
      .limit(MAX_RULES);
    return {
      items: rules.map((rule) => {
        const row = applied.get(rule.id);
        return {
          ruleId: rule.id,
          appliedCount: row?.n ?? 0,
          lastAppliedAt: row ? new Date(row.last) : null,
        };
      }),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listRules)
  .openapi(...ruleStats)
  .openapi(...reorderRules)
  .openapi(...createRule)
  .openapi(...updateRule)
  .openapi(...deleteRule);
