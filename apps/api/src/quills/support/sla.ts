import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { officeHoursSchedules } from "../../database/quills/schema/office-hours";
import { slaPolicies } from "../../database/quills/schema/sla";
import { workflows } from "../../database/quills/schema/workflows";
import { readSettingsKey, writeSettingsKey } from "../feedback/settings-json";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { notFound } from "./ticket-view";

type Policy = typeof slaPolicies.$inferSelect;
const TARGETS = [
  "firstResponseTargetSecs",
  "nextResponseTargetSecs",
  "timeToCloseTargetSecs",
  "timeToResolveTargetSecs",
] as const;
const params = z.object({
  slaPolicyId: flexibleToTypeIdSchema("sla_policy").openapi({
    description: "SLA policy ID. Accepts the TypeID or its UUID.",
    example: "sla_policy_01m8rzbes4fett3wrywmap3pfd",
  }),
});
const target = z
  .number()
  .int()
  .positive()
  .max(365 * 86400)
  .nullable();
const workflowRef = z.object({
  id: z.string().openapi({
    description: "Workflow ID (TypeID).",
    example: "workflow_01m8rzbes5fett3ws9s1avsngp",
  }),
  name: z.string().openapi({
    description: "Workflow name.",
    example: "Route enterprise email",
  }),
  status: z.string().openapi({
    description:
      "Workflow status. `draft`: not running yet; `live`: running; `paused`: stopped for now.",
    example: "live",
  }),
});
const policySchema = z.object({
  id: z.string().openapi({
    description: "SLA policy ID (TypeID).",
    example: "sla_policy_01m8rzbes4fett3wrywmap3pfd",
  }),
  name: z.string().openapi({
    description: "Policy name.",
    example: "Enterprise priority",
  }),
  firstResponseTargetSecs: z.number().nullable().openapi({
    description:
      "Target time to the first teammate reply in a conversation, in seconds. Null: no target.",
    example: 3600,
  }),
  nextResponseTargetSecs: z.number().nullable().openapi({
    description:
      "Target time to each next teammate reply after a customer message, in seconds. Null: no target.",
    example: 14400,
  }),
  timeToCloseTargetSecs: z.number().nullable().openapi({
    description:
      "Target time to close the conversation, in seconds. Null: no target.",
    example: 172800,
  }),
  timeToResolveTargetSecs: z.number().nullable().openapi({
    description:
      "Ticket target: seconds from the policy being applied to the ticket until the ticket reaches a `closed`-category status. Null: no target.",
    example: 259200,
  }),
  pauseOnSnooze: z.boolean().openapi({
    description:
      "Whether the conversation clocks pause while the conversation is snoozed.",
    example: true,
  }),
  pauseOnPending: z.boolean().openapi({
    description:
      "Whether the ticket time-to-resolve clock pauses while the ticket is in a `pending`-category status, such as waiting on the customer.",
    example: true,
  }),
  officeHoursScheduleId: z.string().nullable().openapi({
    description:
      "ID of the office-hours schedule (TypeID) that the policy's clocks follow. Null: none.",
    example: null,
  }),
  archivedAt: nullableResponseTimestamp.openapi({
    description:
      "Time the policy was archived, in ISO 8601 UTC. Null while it's live.",
    example: null,
  }),
  createdAt: responseTimestamp.openapi({
    description: "Time the policy was created, in ISO 8601 UTC.",
    example: "2026-03-14T09:26:53.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description:
      "Time the policy was last changed, archived or restored, in ISO 8601 UTC.",
    example: "2026-03-20T16:02:11.000Z",
  }),
  usedByWorkflows: z.array(workflowRef).openapi({
    description:
      "Workflows, in any status, whose graph has an Apply SLA step for this policy. Deleted workflows are left out. Empty for a new policy.",
  }),
});

/** Workflows whose graph has an apply_sla node for the policy. */
async function referencingWorkflows(db: Database) {
  const rows = await db
    .select({
      id: workflows.id,
      name: workflows.name,
      status: workflows.status,
      graph: workflows.graph,
    })
    .from(workflows)
    .where(isNull(workflows.deletedAt))
    // ponytail: scans every workflow graph in JS; index apply_sla nodes if workflows reach thousands.
    .limit(5000);
  return (policyId: string) =>
    rows
      .filter((w) => {
        const nodes = (w.graph as { nodes?: unknown } | null)?.nodes;
        return (
          Array.isArray(nodes) &&
          nodes.some((node) => {
            const action = (
              node as { action?: { type?: string; policyId?: string } } | null
            )?.action;
            return action?.type === "apply_sla" && action.policyId === policyId;
          })
        );
      })
      .map(({ id, name, status }) => ({ id, name, status }));
}

const view = (p: Policy, usedByWorkflows: z.input<typeof workflowRef>[]) => ({
  id: p.id,
  name: p.name,
  firstResponseTargetSecs: p.firstResponseTargetSecs,
  nextResponseTargetSecs: p.nextResponseTargetSecs,
  timeToCloseTargetSecs: p.timeToCloseTargetSecs,
  timeToResolveTargetSecs: p.timeToResolveTargetSecs,
  pauseOnSnooze: p.pauseOnSnooze,
  pauseOnPending: p.pauseOnPending,
  officeHoursScheduleId: p.officeHoursScheduleId,
  archivedAt: p.deletedAt,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
  usedByWorkflows,
});

async function findPolicy(db: Database, id: Policy["id"], archived = false) {
  const [row] = await db
    .select()
    .from(slaPolicies)
    .where(
      and(
        eq(slaPolicies.id, id),
        archived
          ? isNotNull(slaPolicies.deletedAt)
          : isNull(slaPolicies.deletedAt),
      ),
    )
    .for("update");
  if (!row) throw notFound("SLA policy");
  return row;
}

async function checkSchedule(
  db: Database,
  id: Policy["officeHoursScheduleId"] | undefined,
) {
  if (!id) return;
  const [row] = await db
    .select({ id: officeHoursSchedules.id })
    .from(officeHoursSchedules)
    .where(eq(officeHoursSchedules.id, id));
  if (!row) throw notFound("Office-hours schedule");
}

const listPolicies = defineQuillsRoute({
  method: "get",
  path: "/sla-policies",
  operationId: "listQuillsSlaPolicies",
  summary: "List SLA policies, archived included",
  description:
    "Lists the workspace's SLA policies, live and archived, newest first, up to 500. There is no paging. Each policy names the workflows that apply it. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    items: z.array(policySchema).openapi({
      description: "SLA policies, newest first.",
    }),
  }),
  responseDescription: "The SLA policies",
  handler: async ({ db }) => {
    const rows = await db
      .select()
      .from(slaPolicies)
      .orderBy(desc(slaPolicies.createdAt))
      .limit(500);
    const using = await referencingWorkflows(db);
    return { items: rows.map((p) => view(p, using(p.id))) };
  },
});

const duration = (secs: number) =>
  secs % 86400 === 0
    ? `${secs / 86400}d`
    : secs % 3600 === 0
      ? `${secs / 3600}h`
      : secs % 60 === 0
        ? `${secs / 60}m`
        : `${secs}s`;
const summary = (p: Policy) => {
  const parts = (
    [
      ["first response", p.firstResponseTargetSecs],
      ["next response", p.nextResponseTargetSecs],
      ["close", p.timeToCloseTargetSecs],
      ["resolve", p.timeToResolveTargetSecs],
    ] as const
  ).flatMap(([label, secs]) => (secs ? [`${label} ${duration(secs)}`] : []));
  const text = parts.join(" · ") || "no targets";
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const listOptions = defineQuillsRoute({
  method: "get",
  path: "/sla-policies/options",
  operationId: "listQuillsSlaPolicyOptions",
  summary: "List live SLA policies for a picker",
  description:
    "Lists the live (not archived) SLA policies for a policy picker, newest first, up to 500, each with a short summary of its targets. There is no paging. Requires the `read` permission.",
  action: "read",
  response: z.object({
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "SLA policy ID (TypeID).",
            example: "sla_policy_01m8rzbes4fett3wrywmap3pfd",
          }),
          name: z.string().openapi({
            description: "Policy name.",
            example: "Enterprise priority",
          }),
          targetsSummary: z.string().openapi({
            description:
              "Short summary of the set targets, in the order first response, next response, close, resolve, joined by ` · `. Each duration uses the largest unit that divides it evenly (`d`, `h`, `m` or `s`), so 5,400 seconds reads `90m`. `No targets` when none is set.",
            example: "First response 1h · Close 2d",
          }),
          hasTimeToResolveTarget: z.boolean().openapi({
            description:
              "Whether the policy has a ticket time-to-resolve target.",
            example: false,
          }),
        }),
      )
      .openapi({ description: "Live SLA policies, newest first." }),
  }),
  responseDescription: "The live SLA policies",
  handler: async ({ db }) => ({
    items: (
      await db
        .select()
        .from(slaPolicies)
        .where(isNull(slaPolicies.deletedAt))
        .orderBy(desc(slaPolicies.createdAt))
        .limit(500)
    ).map((p) => ({
      id: p.id,
      name: p.name,
      targetsSummary: summary(p),
      hasTimeToResolveTarget: p.timeToResolveTargetSecs != null,
    })),
  }),
});

const getOfficeHours = defineQuillsRoute({
  method: "get",
  path: "/sla-policies/office-hours",
  operationId: "getQuillsSlaOfficeHours",
  summary: "Get whether the workspace office hours are on",
  description:
    "Returns whether the workspace office hours (`GET /support/office-hours`) are turned on, for the SLA policy editor. A stored value without `enabled: true` reads as off. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    officeHoursEnabled: z.boolean().openapi({
      description: "Whether the workspace office hours are turned on.",
      example: true,
    }),
  }),
  responseDescription: "The office-hours state",
  handler: async ({ db }) => {
    const stored = await readSettingsKey(db, "metadata", "officeHours");
    return {
      officeHoursEnabled:
        !!stored &&
        typeof stored === "object" &&
        (stored as { enabled?: unknown }).enabled === true,
    };
  },
});

const targetRules =
  "From 1 to 31,536,000 (365 days). Null or omitted on create: no target. On update, omit to keep the current value; a set target can be changed but not cleared.";
const fields = {
  name: z.string().trim().min(1).max(120).openapi({
    description: "Policy name, 1 to 120 characters after trimming.",
    example: "Enterprise priority",
  }),
  firstResponseTargetSecs: target.optional().openapi({
    description: `Target time to the first teammate reply in a conversation, in seconds. ${targetRules}`,
    example: 3600,
  }),
  nextResponseTargetSecs: target.optional().openapi({
    description: `Target time to each next teammate reply after a customer message, in seconds. ${targetRules}`,
    example: 14400,
  }),
  timeToCloseTargetSecs: target.optional().openapi({
    description: `Target time to close the conversation, in seconds. ${targetRules}`,
    example: 172800,
  }),
  timeToResolveTargetSecs: target.optional().openapi({
    description: `Ticket target: seconds from the policy being applied to the ticket until it reaches a \`closed\`-category status. ${targetRules}`,
    example: 259200,
  }),
  pauseOnSnooze: z.boolean().optional().openapi({
    description:
      "Whether the conversation clocks pause while the conversation is snoozed. Defaults to true on create; omit on update to keep the current value.",
    example: true,
  }),
  pauseOnPending: z.boolean().optional().openapi({
    description:
      "Whether the ticket time-to-resolve clock pauses while the ticket is in a `pending`-category status. Defaults to true on create; omit on update to keep the current value.",
    example: true,
  }),
  officeHoursScheduleId: flexibleToTypeIdSchema("office_hours")
    .nullable()
    .optional()
    .openapi({
      description:
        "ID of an existing office-hours schedule for the policy's clocks. Accepts the TypeID or its UUID. Null: none. Omitted on create: none; on update: keeps the current schedule.",
      example: "office_hours_01m8rzbes5fett3ws79xsvk7x2",
    }),
};

const createPolicy = defineQuillsRoute({
  method: "post",
  path: "/sla-policies",
  operationId: "createQuillsSlaPolicy",
  summary: "Create an SLA policy",
  description:
    "Creates a live SLA policy. Set at least one target. `pauseOnSnooze` and `pauseOnPending` default to true. Requires the `manage_settings` permission. Records an `sla_policy.created` event.",
  action: "manage_settings",
  body: z
    .object(fields)
    .refine(
      (b) => TARGETS.some((key) => b[key] != null),
      "Set at least one target",
    ),
  response: policySchema,
  responseDescription: "The new SLA policy",
  errors: {
    404: "Office-hours schedule not found",
    409: "Not returned by this route",
  },
  event: (_input, policy) => ({
    type: "sla_policy.created",
    entityType: "sla_policy",
    entityId: policy.id,
  }),
  handler: async ({ db, body }) => {
    await checkSchedule(db, body.officeHoursScheduleId);
    const [row] = await db
      .insert(slaPolicies)
      .values({
        name: body.name,
        firstResponseTargetSecs: body.firstResponseTargetSecs ?? null,
        nextResponseTargetSecs: body.nextResponseTargetSecs ?? null,
        timeToCloseTargetSecs: body.timeToCloseTargetSecs ?? null,
        timeToResolveTargetSecs: body.timeToResolveTargetSecs ?? null,
        pauseOnSnooze: body.pauseOnSnooze ?? true,
        pauseOnPending: body.pauseOnPending ?? true,
        officeHoursScheduleId: body.officeHoursScheduleId ?? null,
      })
      .returning();
    return view(row!, []);
  },
});

const updatePolicy = defineQuillsRoute({
  method: "patch",
  path: "/sla-policies/{slaPolicyId}",
  operationId: "updateQuillsSlaPolicy",
  summary: "Update an SLA policy",
  description:
    "Updates a live SLA policy; send at least one field, and omitted fields keep their values. Targets can be added or changed, never removed once set. Changes apply to conversations and tickets that get the policy later. Requires the `manage_settings` permission. Records an `sla_policy.updated` event.",
  action: "manage_settings",
  params,
  body: z
    .object({ ...fields, name: fields.name.optional() })
    .refine(
      (b) => Object.values(b).some((v) => v !== undefined),
      "Send at least one field",
    ),
  response: policySchema,
  responseDescription: "The SLA policy",
  errors: {
    404: "SLA policy not found or archived, or office-hours schedule not found",
    409: "Targets can be changed but not removed once set: the body sets a target that has a value to null",
  },
  event: ({ params }) => ({
    type: "sla_policy.updated",
    entityType: "sla_policy",
    entityId: params.slaPolicyId,
  }),
  handler: async ({ db, params, body }) => {
    const existing = await findPolicy(db, params.slaPolicyId);
    if (TARGETS.some((key) => existing[key] != null && body[key] === null))
      throw new HTTPException(409, {
        message: "Targets can be changed but not removed once set",
      });
    await checkSchedule(db, body.officeHoursScheduleId);
    const [row] = await db
      .update(slaPolicies)
      .set({
        name: body.name,
        firstResponseTargetSecs: body.firstResponseTargetSecs,
        nextResponseTargetSecs: body.nextResponseTargetSecs,
        timeToCloseTargetSecs: body.timeToCloseTargetSecs,
        timeToResolveTargetSecs: body.timeToResolveTargetSecs,
        pauseOnSnooze: body.pauseOnSnooze,
        pauseOnPending: body.pauseOnPending,
        officeHoursScheduleId: body.officeHoursScheduleId,
        updatedAt: new Date(),
      })
      .where(eq(slaPolicies.id, existing.id))
      .returning();
    return view(row!, (await referencingWorkflows(db))(existing.id));
  },
});

const archivePolicy = defineQuillsRoute({
  method: "post",
  path: "/sla-policies/{slaPolicyId}/archive",
  operationId: "archiveQuillsSlaPolicy",
  summary: "Archive an SLA policy",
  description:
    "Archives a live SLA policy: it leaves the picker list and can no longer be set as the default. Refused (409) while a live workflow applies it. Conversations and tickets that have it keep it, and archiving the default policy doesn't clear the default. Requires the `manage_settings` permission. Records an `sla_policy.archived` event.",
  action: "manage_settings",
  params,
  response: policySchema,
  responseDescription: "The archived SLA policy",
  errors: {
    404: "SLA policy not found or already archived",
    409: "Live workflows apply this policy; the message names them",
  },
  event: ({ params }) => ({
    type: "sla_policy.archived",
    entityType: "sla_policy",
    entityId: params.slaPolicyId,
  }),
  handler: async ({ db, params }) => {
    const existing = await findPolicy(db, params.slaPolicyId);
    const using = (await referencingWorkflows(db))(existing.id);
    const live = using.filter((w) => w.status === "live");
    if (live.length)
      throw new HTTPException(409, {
        message:
          `Live workflows apply this policy: ${live.map((w) => w.name).join(", ")}`.slice(
            0,
            500,
          ),
      });
    const now = new Date();
    const [row] = await db
      .update(slaPolicies)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(slaPolicies.id, existing.id))
      .returning();
    return view(row!, using);
  },
});

const restorePolicy = defineQuillsRoute({
  method: "post",
  path: "/sla-policies/{slaPolicyId}/restore",
  operationId: "restoreQuillsSlaPolicy",
  summary: "Restore an archived SLA policy",
  description:
    "Restores an archived SLA policy so it is live again. Requires the `manage_settings` permission. Records an `sla_policy.restored` event.",
  action: "manage_settings",
  params,
  response: policySchema,
  responseDescription: "The restored SLA policy",
  errors: {
    404: "SLA policy not found or not archived",
    409: "Not returned by this route",
  },
  event: ({ params }) => ({
    type: "sla_policy.restored",
    entityType: "sla_policy",
    entityId: params.slaPolicyId,
  }),
  handler: async ({ db, params }) => {
    const existing = await findPolicy(db, params.slaPolicyId, true);
    const [row] = await db
      .update(slaPolicies)
      .set({ deletedAt: null, updatedAt: new Date() })
      .where(eq(slaPolicies.id, existing.id))
      .returning();
    return view(row!, (await referencingWorkflows(db))(existing.id));
  },
});

const DEFAULT_KEY = "defaultSlaPolicy";
const defaultSchema = z.object({
  policyId: z.string().nullable().openapi({
    description:
      "ID of the default SLA policy (TypeID). Null when no default is set.",
    example: "sla_policy_01m8rzbes4fett3wrywmap3pfd",
  }),
});

const getDefault = defineQuillsRoute({
  method: "get",
  path: "/support/default-sla-policy",
  operationId: "getQuillsDefaultSlaPolicy",
  summary: "Get the default SLA policy",
  description:
    "Returns the workspace's default SLA policy, meant for new conversations that no workflow gives a policy. `policyId` is null when none is set. The ID is returned as stored, even if that policy was archived later. The default is stored only: nothing currently applies it to conversations automatically. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: defaultSchema,
  responseDescription: "The default SLA policy",
  handler: async ({ db }) => {
    const stored = await readSettingsKey(db, "metadata", DEFAULT_KEY);
    const id = (stored as { policyId?: unknown } | undefined)?.policyId;
    return { policyId: typeof id === "string" ? id : null };
  },
});

const setDefault = defineQuillsRoute({
  method: "put",
  path: "/support/default-sla-policy",
  operationId: "setQuillsDefaultSlaPolicy",
  summary: "Set the default SLA policy",
  description:
    "Sets or clears the workspace's default SLA policy and returns it. The policy must be live. The default is stored only: nothing currently applies it to conversations automatically. Requires the `manage_settings` permission. Records a `settings.default_sla_policy_updated` event.",
  action: "manage_settings",
  body: z.object({
    policyId: flexibleToTypeIdSchema("sla_policy").nullable().openapi({
      description:
        "ID of a live SLA policy to make the default. Accepts the TypeID or its UUID. Null clears the default.",
      example: "sla_policy_01m8rzbes4fett3wrywmap3pfd",
    }),
  }),
  response: defaultSchema,
  responseDescription: "The default SLA policy",
  errors: {
    404: "SLA policy not found or archived",
    409: "The stored workspace settings are not a JSON object; they were left unchanged",
  },
  event: ({ workspaceId }) => ({
    type: "settings.default_sla_policy_updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) => {
    if (body.policyId) await findPolicy(db, body.policyId);
    return writeSettingsKey(db, "metadata", DEFAULT_KEY, () => ({
      policyId: body.policyId,
    }));
  },
});

/** Teammate routes for SLA policies and the default policy. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listPolicies)
  .openapi(...listOptions)
  .openapi(...getOfficeHours)
  .openapi(...createPolicy)
  .openapi(...updatePolicy)
  .openapi(...archivePolicy)
  .openapi(...restorePolicy)
  .openapi(...getDefault)
  .openapi(...setDefault);
