import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { principal, user } from "../../database/quills/schema/auth";
import {
  conversations,
  conversationTagAssignments,
  conversationTags,
} from "../../database/quills/schema/conversation";
import { macros } from "../../database/quills/schema/macros";
import { teams } from "../../database/quills/schema/teams";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { memberUserIds } from "../framework/platform-reads";
import { findConversation } from "./conversation-model";
import { findTeam, findTeammate, notFound, PRIORITIES } from "./ticket-view";
import { assertConversationVisible } from "./visibility";

type Action = (typeof macros.$inferSelect)["actions"][number];
const SCOPES = ["support", "feedback", "both"] as const;
const PRESETS = ["until_reply", "tomorrow", "next_week"] as const;
const VARIABLES = [
  "firstName",
  "lastName",
  "email",
  "conversationTitle",
] as const;
const params = z.object({
  macroId: flexibleToTypeIdSchema("macro").openapi({
    description:
      "Macro ID. Accepts the TypeID or its UUID. Deleted macros are not found.",
    example: "macro_01m8rzdgxqecrb410yhjewaqhc",
  }),
});
const loadMembers = ({ workspaceId }: { workspaceId: string }) =>
  memberUserIds(workspaceId);
const scopeDescription =
  "Where the macro is offered. `support`: the support inbox composer; `feedback`: the feedback surfaces; `both`: everywhere.";
const priorityDescription =
  "Priority to set. `none` clears it; `low`, `medium`, `high` and `urgent` go from lowest to highest.";
const presetDescription =
  "When the conversation wakes. `until_reply`: when the customer replies; `tomorrow`: 09:00 UTC the next day; `next_week`: 09:00 UTC seven days later.";
const actionType = (description: string) => ({
  description: `Action type. ${description}`,
});

const actionInput = z
  .discriminatedUnion("type", [
    z.object({
      type: z
        .literal("assign_agent")
        .openapi(
          actionType("`assign_agent`: assign the conversation to a teammate."),
        ),
      principalId: flexibleToTypeIdSchema("principal").openapi({
        description:
          "Principal ID of a current workspace member to assign. Accepts the TypeID or its UUID.",
        example: "principal_01m8rzdgxqecrb4117p85yxmdw",
      }),
    }),
    z.object({
      type: z
        .literal("assign_team")
        .openapi(
          actionType("`assign_team`: assign the conversation to a team."),
        ),
      teamId: flexibleToTypeIdSchema("team").openapi({
        description:
          "ID of a live team of this workspace. Accepts the TypeID or its UUID.",
        example: "team_01m8rzdgxqecrb411a33m7dten",
      }),
    }),
    z.object({
      type: z
        .literal("add_tag")
        .openapi(actionType("`add_tag`: add a tag to the conversation.")),
      tagId: flexibleToTypeIdSchema("conversation_tag").openapi({
        description:
          "ID of a live conversation tag of this workspace. Accepts the TypeID or its UUID.",
        example: "conversation_tag_01m8rzdgxpecrb40zvgem6jqmt",
      }),
    }),
    z.object({
      type: z
        .literal("set_priority")
        .openapi(
          actionType("`set_priority`: set the conversation's priority."),
        ),
      priority: z.enum(PRIORITIES).openapi({
        description: priorityDescription,
        example: "high",
      }),
    }),
    z.object({
      type: z
        .literal("snooze")
        .openapi(actionType("`snooze`: snooze the conversation.")),
      preset: z.enum(PRESETS).openapi({
        description: presetDescription,
        example: "tomorrow",
      }),
    }),
    z.object({
      type: z
        .literal("close")
        .openapi(actionType("`close`: close the conversation.")),
    }),
    z.object({
      type: z
        .literal("set_attribute")
        .openapi(
          actionType(
            "`set_attribute`: set a custom attribute on the conversation.",
          ),
        ),
      key: z.string().min(1).max(80).openapi({
        description:
          "Conversation attribute key to set, 1 to 80 characters. Not checked against the attribute definitions.",
        example: "plan_tier",
      }),
      value: z
        .union([
          z.string().max(1000),
          z.number(),
          z.boolean(),
          z.array(z.string().max(200)).max(50),
          z.null(),
        ])
        .openapi({
          description:
            "Value to store: a string up to 1,000 characters, a number, a boolean, an array of up to 50 strings (up to 200 characters each), or null. Not checked against the attribute's field type.",
          example: "opt_3f6c2a9e-8b1d-4f7a-9c2e-5d4b7a1e0f93",
        }),
    }),
  ])
  .openapi({
    description:
      "One action the macro runs on the conversation it's applied to. `type` selects the action and its fields.",
  });
const actionsInput = z.array(actionInput).max(20);

const actionSchema = z
  .object({
    type: z
      .enum([
        "assign_agent",
        "assign_team",
        "add_tag",
        "set_priority",
        "snooze",
        "close",
        "set_attribute",
      ])
      .openapi({
        description:
          "Action type. `assign_agent`: assign a teammate (`principalId`); `assign_team`: assign a team (`teamId`); `add_tag`: add a tag (`tagId`); `set_priority`: set the priority (`priority`); `snooze`: snooze (`preset`); `close`: close the conversation; `set_attribute`: set a custom attribute (`key` with `value` or `values`).",
        example: "add_tag",
      }),
    principalId: z.string().optional().openapi({
      description:
        "Principal ID (TypeID) of the teammate to assign. Only on `assign_agent`.",
      example: "principal_01m8rzdgxqecrb4117p85yxmdw",
    }),
    teamId: z.string().optional().openapi({
      description: "ID (TypeID) of the team to assign. Only on `assign_team`.",
      example: "team_01m8rzdgxqecrb411a33m7dten",
    }),
    tagId: z.string().optional().openapi({
      description: "ID (TypeID) of the tag to add. Only on `add_tag`.",
      example: "conversation_tag_01m8rzdgxpecrb40zvgem6jqmt",
    }),
    priority: z
      .enum(PRIORITIES)
      .optional()
      .openapi({
        description: `${priorityDescription} Only on \`set_priority\`.`,
        example: "high",
      }),
    preset: z
      .enum(PRESETS)
      .optional()
      .openapi({
        description: `${presetDescription} Only on \`snooze\`.`,
        example: "tomorrow",
      }),
    key: z.string().optional().openapi({
      description: "Conversation attribute key. Only on `set_attribute`.",
      example: "plan_tier",
    }),
    value: z
      .union([z.string(), z.number(), z.boolean()])
      .nullable()
      .optional()
      .openapi({
        description:
          "Single value to set. Only on `set_attribute` with a non-list value; null unsets.",
        example: "enterprise",
      }),
    /** A list value of set_attribute. */
    values: z
      .array(z.string())
      .optional()
      .openapi({
        description:
          "List value to set. Only on `set_attribute` with a list value, in place of `value`.",
        example: ["opt_3f6c2a9e-8b1d-4f7a-9c2e-5d4b7a1e0f93"],
      }),
  })
  .openapi({ description: "One action the macro runs when applied." });
const macroSchema = z
  .object({
    id: z.string().openapi({
      description: "Macro ID (TypeID).",
      example: "macro_01m8rzdgxqecrb410yhjewaqhc",
    }),
    name: z.string().openapi({
      description:
        "Macro name shown in the macro list and the composer picker.",
      example: "Password reset steps",
    }),
    body: z.string().openapi({
      description:
        "Reply text with optional `{firstName}`, `{lastName}`, `{email}` and `{conversationTitle}` variables, filled in when the macro is applied.",
      example:
        "Hi {firstName}, you can reset your password from the sign-in page. Let me know if the link doesn't arrive.",
    }),
    scope: z.enum(SCOPES).openapi({
      description: scopeDescription,
      example: "support",
    }),
    actions: z.array(actionSchema).openapi({
      description: "Actions the macro runs when applied, in order.",
    }),
  })
  .openapi({ description: "A macro: a saved reply with optional actions." });
const columns = {
  id: macros.id,
  name: macros.name,
  body: macros.body,
  scope: macros.scope,
  actions: macros.actions,
};
type MacroRow = {
  [K in keyof typeof columns]: (typeof macros.$inferSelect)[K];
};

const view = (row: MacroRow): z.input<typeof macroSchema> => ({
  ...row,
  actions: row.actions.map((action): z.input<typeof actionSchema> => {
    if (action.type !== "set_attribute") return action;
    return Array.isArray(action.value)
      ? { type: action.type, key: action.key, values: action.value }
      : { type: action.type, key: action.key, value: action.value };
  }),
});

/** Every teammate, team and tag an action names must exist in this workspace. */
async function checkActions(
  db: Database,
  members: readonly string[],
  actions: z.output<typeof actionsInput>,
) {
  for (const action of actions) {
    if (action.type === "assign_agent")
      await findTeammate(db, members, action.principalId);
    if (action.type === "assign_team") await findTeam(db, action.teamId);
    if (action.type === "add_tag") {
      const [tag] = await db
        .select({ id: conversationTags.id })
        .from(conversationTags)
        .where(
          and(
            eq(conversationTags.id, action.tagId),
            isNull(conversationTags.deletedAt),
          ),
        );
      if (!tag) throw notFound("Tag");
    }
  }
}

async function findMacro(db: Database, id: MacroRow["id"]) {
  const [row] = await db
    .select(columns)
    .from(macros)
    .where(and(eq(macros.id, id), isNull(macros.deletedAt)));
  if (!row) throw notFound("Macro");
  return row;
}

const listMacros = defineQuillsRoute({
  method: "get",
  path: "/macros",
  operationId: "listQuillsMacros",
  summary: "List saved replies (macros)",
  description:
    "Lists the workspace's macros, newest first, at most 500 with no pagination. Deleted macros are left out. `surface` limits the list to the macros a composer offers: those of its own scope and those scoped `both`. Requires the `read` permission.",
  action: "read",
  query: z.object({
    surface: z.enum(["support", "feedback"]).optional().openapi({
      description:
        "Composer to list macros for. `support`: macros scoped `support` or `both`; `feedback`: macros scoped `feedback` or `both`. Omit for every macro.",
      example: "support",
    }),
  }),
  response: z.object({
    items: z.array(macroSchema).openapi({
      description: "Macros, newest first.",
    }),
  }),
  responseDescription: "The macros",
  handler: async ({ db, query }) => ({
    items: (
      await db
        .select(columns)
        .from(macros)
        .where(
          and(
            isNull(macros.deletedAt),
            query.surface && inArray(macros.scope, [query.surface, "both"]),
          ),
        )
        .orderBy(desc(macros.createdAt))
        // ponytail: a macro library is hundreds at most; page it if one grows past this.
        .limit(500)
    ).map(view),
  }),
});

const name = z.string().trim().min(1).max(80).openapi({
  description: "Macro name, 1 to 80 characters after trimming.",
  example: "Password reset steps",
});
const body = z.string().min(1).max(4000).openapi({
  description:
    "Reply text, 1 to 4,000 characters. `{firstName}`, `{lastName}`, `{email}` and `{conversationTitle}` are filled in when the macro is applied; any other `{word}` is removed.",
  example:
    "Hi {firstName}, you can reset your password from the sign-in page. Let me know if the link doesn't arrive.",
});
const actionCheck =
  "A teammate, team or tag that an action names doesn't exist in this workspace";

const createMacro = defineQuillsRoute({
  method: "post",
  path: "/macros",
  operationId: "createQuillsMacro",
  summary: "Create a macro",
  description:
    "Creates a macro: a saved reply with up to 20 actions to run when it's applied, created by the caller. An `assign_agent` action must name a current workspace member, `assign_team` a live team and `add_tag` a live tag. `set_attribute` keys and values aren't checked. Requires the `manage_settings` permission. Records a `macro.created` event.",
  action: "manage_settings",
  body: z.object({
    name,
    body,
    scope: z
      .enum(SCOPES)
      .default("support")
      .openapi({
        description: `${scopeDescription} Defaults to \`support\`.`,
        example: "support",
      }),
    actions: actionsInput.default([]).openapi({
      description:
        "Actions to run, in order, when the macro is applied. Up to 20. Defaults to none.",
    }),
  }),
  response: macroSchema,
  responseDescription: "The new macro",
  errors: { 404: actionCheck },
  event: (_input, macro) => ({
    type: "macro.created",
    entityType: "macro",
    entityId: macro.id,
  }),
  load: loadMembers,
  handler: async ({ db, actor, body: input, loaded }) => {
    await checkActions(db, loaded, input.actions);
    const [row] = await db
      .insert(macros)
      .values({
        name: input.name,
        body: input.body,
        scope: input.scope,
        actions: input.actions as Action[],
        createdByPrincipalId: actor.principalId,
      })
      .returning(columns);
    return view(row!);
  },
});

const updateMacro = defineQuillsRoute({
  method: "patch",
  path: "/macros/{macroId}",
  operationId: "updateQuillsMacro",
  summary: "Update a macro",
  description:
    "Updates a macro's name, body, scope or actions. Send at least one field; omitted fields keep their value, and `actions` replaces the whole list. Actions are checked as on create. Requires the `manage_settings` permission. Records a `macro.updated` event.",
  action: "manage_settings",
  params,
  body: z
    .object({
      name: name.optional(),
      body: body.optional(),
      scope: z.enum(SCOPES).optional().openapi({
        description: scopeDescription,
        example: "both",
      }),
      actions: actionsInput.optional().openapi({
        description:
          "New action list, up to 20, run in order when the macro is applied. Replaces every saved action; `[]` removes them all.",
      }),
    })
    .refine(
      (b) => Object.values(b).some((v) => v !== undefined),
      "Send at least one field",
    ),
  response: macroSchema,
  responseDescription: "The updated macro",
  errors: {
    404: "The macro doesn't exist in this workspace or was deleted, or a teammate, team or tag that an action names doesn't exist",
  },
  event: ({ params }) => ({
    type: "macro.updated",
    entityType: "macro",
    entityId: params.macroId,
  }),
  load: loadMembers,
  handler: async ({ db, params, body: input, loaded }) => {
    await findMacro(db, params.macroId);
    if (input.actions) await checkActions(db, loaded, input.actions);
    const [row] = await db
      .update(macros)
      .set({
        name: input.name,
        body: input.body,
        scope: input.scope,
        actions: input.actions as Action[] | undefined,
        updatedAt: new Date(),
      })
      .where(eq(macros.id, params.macroId))
      .returning(columns);
    return view(row!);
  },
});

const deleteMacro = defineQuillsRoute({
  method: "delete",
  path: "/macros/{macroId}",
  operationId: "deleteQuillsMacro",
  summary: "Delete a macro",
  description:
    "Deletes (soft-deletes) a macro: it leaves every list and can no longer be applied, and the row stays for attribution. Requires the `manage_settings` permission. Records a `macro.deleted` event.",
  action: "manage_settings",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted macro (TypeID).",
      example: "macro_01m8rzdgxqecrb410yhjewaqhc",
    }),
  }),
  responseDescription: "The deleted macro's ID",
  errors: {
    404: "The macro doesn't exist in this workspace or was already deleted",
  },
  event: ({ params }) => ({
    type: "macro.deleted",
    entityType: "macro",
    entityId: params.macroId,
  }),
  handler: async ({ db, params }) => {
    await findMacro(db, params.macroId);
    await db
      .update(macros)
      .set({ deletedAt: new Date() })
      .where(eq(macros.id, params.macroId));
    return { id: params.macroId };
  },
});

/** 09:00 UTC on the day after `from`, plus `extraDays`. */
const nineAm = (from: Date, extraDays: number) => {
  const at = new Date(from);
  at.setUTCDate(at.getUTCDate() + 1 + extraDays);
  at.setUTCHours(9, 0, 0, 0);
  return at;
};

const applyMacro = defineQuillsRoute({
  method: "post",
  path: "/macros/{macroId}/apply",
  operationId: "applyQuillsMacro",
  summary: "Apply a macro to a conversation",
  description:
    "Renders the macro's body for a conversation and runs its actions on that conversation in one transaction. It doesn't send a reply: the rendered body is returned for the composer. Variables are filled from the conversation's customer: `{firstName}` is the first word of their name and `{lastName}` the rest, `{email}` is their email address (never a generated placeholder address), `{conversationTitle}` is the conversation's subject; a variable with no value, or an unknown `{word}`, becomes empty. Actions run in order and a later one wins on the same field: `snooze` sets the status to `snoozed` with its wake time, `close` sets it to `closed` and records the resolution time without checking attributes marked required to close, and `set_attribute` stores the value as given. An action whose teammate, team or tag no longer exists is skipped and not listed in `applied`. Requires the `update` permission. Records a `macro.applied` event with the conversation ID.",
  action: "update",
  params,
  body: z.object({
    conversationId: flexibleToTypeIdSchema("conversation").openapi({
      description:
        "ID of the conversation to apply the macro to. Accepts the TypeID or its UUID.",
      example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
    }),
  }),
  response: z.object({
    body: z.string().openapi({
      description:
        "The macro body with its variables filled in, ready to edit and send.",
      example:
        "Hi Ada, you can reset your password from the sign-in page. Let me know if the link doesn't arrive.",
    }),
    applied: z.array(z.string()).openapi({
      description:
        "Short human-readable line per action that ran, in order, such as `Assigned to team Billing`, `Tagged Refund`, `Priority set to high`, `Snoozed`, `Closed` or `Set plan_tier`.",
      example: ["Tagged Billing", "Priority set to high", "Closed"],
    }),
  }),
  responseDescription: "The rendered body and the applied actions",
  errors: {
    404: "The macro or the conversation doesn't exist in this workspace",
  },
  event: ({ params, body: input }) => ({
    type: "macro.applied",
    entityType: "macro",
    entityId: params.macroId,
    payload: { conversationId: input.conversationId },
  }),
  load: loadMembers,
  handler: async ({ db, actor, params, body: input, loaded }) => {
    const macro = await findMacro(db, params.macroId);
    const locked = await findConversation(db, input.conversationId, true);
    await assertConversationVisible(db, locked, actor, { requireReply: true });
    const [conversation] = await db
      .select({
        id: conversations.id,
        subject: conversations.subject,
        customAttributes: conversations.customAttributes,
        displayName: principal.displayName,
        contactEmail: principal.contactEmail,
        userName: user.name,
        userEmail: user.email,
      })
      .from(conversations)
      .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
      .leftJoin(user, eq(user.id, principal.userId))
      .where(eq(conversations.id, locked.id));
    if (!conversation) throw notFound("Conversation");
    const fullName = (
      conversation.userName ??
      conversation.displayName ??
      ""
    ).trim();
    const parts = fullName.split(/\s+/).filter(Boolean);
    // Synthetic visitor addresses (packages/email anon domain) are never shown as an email.
    const real = (email: string | null) =>
      email && !email.toLowerCase().endsWith("@anon.quills.io") ? email : null;
    const context: Record<(typeof VARIABLES)[number], string | null> = {
      firstName: parts[0] ?? null,
      lastName: parts.length > 1 ? parts.slice(1).join(" ") : null,
      email: real(conversation.userEmail) ?? real(conversation.contactEmail),
      conversationTitle: conversation.subject,
    };
    const rendered = macro.body.replace(/\{(\w+)\}/g, (_m, token: string) =>
      (VARIABLES as readonly string[]).includes(token)
        ? (context[token as (typeof VARIABLES)[number]] ?? "")
        : "",
    );
    const now = new Date();
    const applied: string[] = [];
    const set: Partial<typeof conversations.$inferInsert> = {};
    const attributes = {
      ...(conversation.customAttributes as Record<string, unknown>),
    };
    for (const action of macro.actions) {
      switch (action.type) {
        case "assign_agent": {
          const teammate = await findTeammate(
            db,
            loaded,
            action.principalId as never,
          ).catch(() => null);
          if (!teammate) break;
          set.assignedAgentPrincipalId = teammate.id;
          applied.push(`Assigned to ${teammate.displayName ?? "a teammate"}`);
          break;
        }
        case "assign_team": {
          const [team] = await db
            .select({ id: teams.id, name: teams.name })
            .from(teams)
            .where(
              and(
                eq(teams.id, action.teamId as never),
                isNull(teams.deletedAt),
              ),
            );
          if (!team) break;
          set.assignedTeamId = team.id;
          applied.push(`Assigned to team ${team.name}`);
          break;
        }
        case "add_tag": {
          const [tag] = await db
            .select({ id: conversationTags.id, name: conversationTags.name })
            .from(conversationTags)
            .where(
              and(
                eq(conversationTags.id, action.tagId as never),
                isNull(conversationTags.deletedAt),
              ),
            );
          if (!tag) break;
          await db
            .insert(conversationTagAssignments)
            .values({
              conversationId: conversation.id,
              conversationTagId: tag.id,
            })
            .onConflictDoNothing();
          applied.push(`Tagged ${tag.name}`);
          break;
        }
        case "set_priority":
          set.priority = action.priority;
          applied.push(`Priority set to ${action.priority}`);
          break;
        case "snooze":
          set.status = "snoozed";
          set.snoozedUntil =
            action.preset === "until_reply"
              ? null
              : nineAm(now, action.preset === "next_week" ? 6 : 0);
          applied.push("Snoozed");
          break;
        case "close":
          set.status = "closed";
          set.snoozedUntil = null;
          set.resolvedAt = now;
          applied.push("Closed");
          break;
        case "set_attribute":
          attributes[action.key] = action.value;
          set.customAttributes = attributes;
          applied.push(`Set ${action.key}`);
          break;
      }
    }
    if (Object.keys(set).length)
      await db
        .update(conversations)
        .set({ ...set, updatedAt: now })
        .where(eq(conversations.id, conversation.id));
    return { body: rendered, applied };
  },
});

/** Teammate routes for macros: the library and applying one to a conversation. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listMacros)
  .openapi(...createMacro)
  .openapi(...updateMacro)
  .openapi(...deleteMacro)
  .openapi(...applyMacro);
