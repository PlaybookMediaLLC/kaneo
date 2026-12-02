import { asc, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { agentSkills } from "../../database/quills/schema/agent-skills";
import { someField } from "../feedback/schemas";
import { uniqueConflict } from "../support/conversation-model";
import { defineQuillsRoute, type Database } from "../framework/define-route";

// Skills: named procedures an agent reads when they apply. A skill is instructions, never a tool.

const MAX_SKILLS = 100;
const params = z.object({
  skillId: flexibleToTypeIdSchema("skill").openapi({
    description: "The skill's ID (TypeID or UUID)",
    example: "skill_01m8rxfrbhfzr9r837k90wcggm",
  }),
});
const assignments = z
  .object({
    agent: z.boolean().openapi({
      description: "Whether the customer agent reads the skill",
      example: false,
    }),
    copilot: z.boolean().openapi({
      description: "Whether the teammate copilot reads the skill",
      example: true,
    }),
  })
  .openapi({ description: "Which agents read the skill when it applies" });
const allowedToolsField = z
  .array(z.string().trim().min(1).max(100))
  .max(50)
  .openapi({
    description:
      "Write tools that an agent may use while the skill is active. When any active skill lists tools, write tools outside the combined lists are disabled. Empty: no restriction.",
    example: ["set_conversation_status", "add_private_note"],
  });
const skillSchema = z.object({
  id: z.string().openapi({
    description: "The skill's ID",
    example: "skill_01m8rxfrbhfzr9r837k90wcggm",
  }),
  name: z.string().openapi({
    description: "Skill name, unique in the workspace ignoring case",
    example: "Refund requests",
  }),
  whenToUse: z.string().openapi({
    description: "When the skill applies, as the agent's prompt states it",
    example: "a customer asks for a refund or a billing correction",
  }),
  instructions: z.string().openapi({
    description:
      "The procedure that the agent follows. The prompt includes at most the first 2,000 characters.",
    example:
      "Confirm the order number, check the plan, then propose a refund for a teammate to approve.",
  }),
  assignments,
  allowedTools: allowedToolsField,
  enabled: z.boolean().openapi({
    description:
      "Whether agents read the skill. Disabled skills are kept but ignored.",
    example: true,
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the skill was created",
    example: "2026-11-30T14:05:00.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description: "When the skill last changed",
    example: "2026-11-30T14:05:00.000Z",
  }),
});
const columns = {
  id: agentSkills.id,
  name: agentSkills.name,
  whenToUse: agentSkills.whenToUse,
  instructions: agentSkills.instructions,
  assignments: agentSkills.assignments,
  allowedTools: agentSkills.allowedTools,
  enabled: agentSkills.enabled,
  createdAt: agentSkills.createdAt,
  updatedAt: agentSkills.updatedAt,
};
const fields = {
  name: z.string().trim().min(1).max(80).openapi({
    description: "Skill name, unique in the workspace ignoring case",
    example: "Refund requests",
  }),
  whenToUse: z.string().trim().min(1).max(240).openapi({
    description: "When the skill applies, as the agent's prompt states it",
    example: "a customer asks for a refund or a billing correction",
  }),
  instructions: z.string().trim().min(1).max(8000).openapi({
    description:
      "The procedure that the agent follows. The prompt includes at most the first 2,000 characters.",
    example:
      "Confirm the order number, check the plan, then propose a refund for a teammate to approve.",
  }),
  assignments,
  allowedTools: allowedToolsField,
  enabled: z.boolean().openapi({
    description: "Whether agents read the skill",
    example: true,
  }),
};
const errors = {
  404: "No skill with this ID in the workspace",
  409: "Another skill in the workspace has this name, ignoring case",
};
type Row = Omit<
  typeof agentSkills.$inferSelect,
  "workspaceId" | "createdByPrincipalId"
>;
const view = (row: Row) => ({
  ...row,
  assignments: {
    agent: row.assignments?.agent === true,
    copilot: row.assignments?.copilot === true,
  },
  allowedTools: Array.isArray(row.allowedTools) ? row.allowedTools : [],
});
const duplicate = uniqueConflict("Another skill has this name");
async function nameTaken(db: Database, name: string, except?: string) {
  const [row] = await db
    .select({ id: agentSkills.id })
    .from(agentSkills)
    .where(sql`lower(${agentSkills.name}) = lower(${name})`);
  if (row && row.id !== except)
    throw new HTTPException(409, { message: "Another skill has this name" });
}

const listSkills = defineQuillsRoute({
  method: "get",
  path: "/assistant/skills",
  operationId: "listQuillsSkills",
  summary: "List the assistant skills",
  description: `Lists the workspace's assistant skills, sorted by name, up to ${MAX_SKILLS}. A skill is a named procedure that an assigned agent reads when it applies; it is instructions, never a tool. Each agent reads at most 10 enabled skills assigned to it, by name. Requires the \`manage_settings\` permission.`,
  action: "manage_settings",
  response: z.object({
    items: z
      .array(skillSchema)
      .openapi({ description: "The skills, sorted by name" }),
  }),
  responseDescription: "The skills, by name",
  handler: async ({ db }) => ({
    items: (
      await db
        .select(columns)
        .from(agentSkills)
        .orderBy(asc(agentSkills.name))
        .limit(MAX_SKILLS)
    ).map(view),
  }),
});

const createSkill = defineQuillsRoute({
  method: "post",
  path: "/assistant/skills",
  operationId: "createQuillsSkill",
  summary: "Create an assistant skill",
  description: `Creates an assistant skill. Names are unique, ignoring case. A workspace has at most ${MAX_SKILLS} skills. Records an \`assistant_skill.created\` event. Requires the \`manage_settings\` permission.`,
  action: "manage_settings",
  body: z.object({
    ...fields,
    assignments: assignments.default({ agent: false, copilot: true }).openapi({
      description: "Which agents read the skill. Default: the copilot only.",
    }),
    allowedTools: allowedToolsField.default([]),
    enabled: fields.enabled.default(true),
  }),
  response: skillSchema,
  responseDescription: "The new skill",
  errors: {
    409: `Another skill in the workspace has this name, ignoring case, or the workspace already has ${MAX_SKILLS} skills`,
  },
  event: (_input, skill) => ({
    type: "assistant_skill.created",
    entityType: "assistant_skill",
    entityId: skill.id,
  }),
  handler: async ({ db, actor, body }) => {
    if ((await db.$count(agentSkills)) >= MAX_SKILLS)
      throw new HTTPException(409, {
        message: `A workspace has at most ${MAX_SKILLS} skills`,
      });
    await nameTaken(db, body.name);
    const [row] = await db
      .insert(agentSkills)
      .values({
        name: body.name,
        whenToUse: body.whenToUse,
        instructions: body.instructions,
        assignments: body.assignments,
        allowedTools: body.allowedTools,
        enabled: body.enabled,
        createdByPrincipalId: actor.principalId,
      })
      .returning(columns)
      .catch(duplicate);
    return view(row!);
  },
});

const updateSkill = defineQuillsRoute({
  method: "patch",
  path: "/assistant/skills/{skillId}",
  operationId: "updateQuillsSkill",
  summary: "Update an assistant skill",
  description:
    "Changes the fields you send; send at least one. Records an `assistant_skill.updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  body: z
    .object({
      name: fields.name.optional(),
      whenToUse: fields.whenToUse.optional(),
      instructions: fields.instructions.optional(),
      assignments: assignments.optional(),
      allowedTools: allowedToolsField.optional(),
      enabled: fields.enabled.optional(),
    })
    .refine(someField, {
      message: "Change at least one field",
    }),
  response: skillSchema,
  responseDescription: "The updated skill",
  errors,
  event: ({ params }) => ({
    type: "assistant_skill.updated",
    entityType: "assistant_skill",
    entityId: params.skillId,
  }),
  handler: async ({ db, params, body }) => {
    if (body.name) await nameTaken(db, body.name, params.skillId);
    const [row] = await db
      .update(agentSkills)
      .set({
        name: body.name,
        whenToUse: body.whenToUse,
        instructions: body.instructions,
        assignments: body.assignments,
        allowedTools: body.allowedTools,
        enabled: body.enabled,
        updatedAt: new Date(),
      })
      .where(eq(agentSkills.id, params.skillId))
      .returning(columns)
      .catch(duplicate);
    if (!row) throw new HTTPException(404, { message: "Skill not found" });
    return view(row);
  },
});

const deleteSkill = defineQuillsRoute({
  method: "delete",
  path: "/assistant/skills/{skillId}",
  operationId: "deleteQuillsSkill",
  summary: "Delete an assistant skill",
  description:
    "Deletes the skill permanently. Records an `assistant_skill.deleted` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "The deleted skill's ID",
      example: "skill_01m8rxfrbhfzr9r837k90wcggm",
    }),
  }),
  responseDescription: "The deleted skill's ID",
  errors: { 404: "No skill with this ID in the workspace" },
  event: ({ params }) => ({
    type: "assistant_skill.deleted",
    entityType: "assistant_skill",
    entityId: params.skillId,
  }),
  handler: async ({ db, params }) => {
    const [row] = await db
      .delete(agentSkills)
      .where(eq(agentSkills.id, params.skillId))
      .returning({ id: agentSkills.id });
    if (!row) throw new HTTPException(404, { message: "Skill not found" });
    return { id: row.id };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listSkills)
  .openapi(...createSkill)
  .openapi(...updateSkill)
  .openapi(...deleteSkill);
