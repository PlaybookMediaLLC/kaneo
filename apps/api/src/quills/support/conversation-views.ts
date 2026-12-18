import { productOptions, productOptionsSchema } from "../products/model";
import { supportProducts } from "../../database/quills/schema/support-products";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { conversationTags } from "../../database/quills/schema/conversation";
import {
  conversationViewPins,
  conversationViews,
} from "../../database/quills/schema/conversation-views";
import { teams } from "../../database/quills/schema/teams";
import { requireAll } from "../feedback/id-sets";
import { someField } from "../feedback/schemas";
import {
  defineQuillsRoute,
  type Database,
  type QuillsActor,
} from "../framework/define-route";
import { countPinnedViews } from "./view-counts";
import { notFound, priorities, statuses } from "./conversation-model";

// Saved inbox views: workspace-shared by default, or private to their creator. Pins are personal.

const viewParams = z.object({
  viewId: flexibleToTypeIdSchema("conversation_view").openapi({
    description:
      "Saved view ID. Accepts the TypeID or its UUID. Deleted views, and other teammates' private views, are not found.",
    example: "conversation_view_01m8rzdgxqecrb410kagt8m9wy",
  }),
});
const id = z.string().min(1).max(64);
const fieldOf = (description: string) => ({
  description: `Rule type. ${description}`,
});
const rule = z
  .discriminatedUnion("field", [
    z.object({
      field: z
        .literal("product")
        .openapi(fieldOf("Originating support product.")),
      value: id.openapi({
        description:
          "Support product ID, or unassigned for conversations without one.",
        example: "unassigned",
      }),
    }),
    z.object({
      field: z
        .literal("status")
        .openapi(fieldOf("`status`: conversations with this status.")),
      value: z.enum(statuses).openapi({
        description:
          "Conversation status. `open`: active; `snoozed`: set aside; `closed`: ended.",
        example: "open",
      }),
    }),
    z.object({
      field: z
        .literal("priority")
        .openapi(fieldOf("`priority`: items with this priority.")),
      value: z.enum(priorities).openapi({
        description:
          "Priority. `none` means no priority set; `low`, `medium`, `high` and `urgent` go from lowest to highest.",
        example: "urgent",
      }),
    }),
    z.object({
      field: z
        .literal("assignee")
        .openapi(fieldOf("`assignee`: items with this assigned teammate.")),
      value: id.openapi({
        description:
          "`me` for the teammate using the view, `unassigned` for no assigned teammate, or a teammate's principal ID (TypeID or UUID; stored as the TypeID). Up to 64 characters.",
        example: "me",
      }),
    }),
    z.object({
      field: z
        .literal("team")
        .openapi(fieldOf("`team`: items assigned to this team.")),
      value: id.openapi({
        description:
          "ID of a live team of this workspace. Accepts the TypeID or its UUID; stored as the TypeID.",
        example: "team_01m8rzdgxqecrb411a33m7dten",
      }),
    }),
    z.object({
      field: z
        .literal("tag")
        .openapi(fieldOf("`tag`: conversations that carry this tag.")),
      value: id.openapi({
        description:
          "ID of a live conversation tag of this workspace. Accepts the TypeID or its UUID; stored as the TypeID.",
        example: "conversation_tag_01m8rzdgxpecrb40zvgem6jqmt",
      }),
    }),
    z.object({
      field: z
        .literal("source")
        .openapi(fieldOf("`source`: conversations from this source.")),
      value: z.string().min(1).max(32).openapi({
        description:
          "Source the conversation arrived from, such as `widget`, `portal` or `email`. 1 to 32 characters.",
        example: "widget",
      }),
    }),
    z.object({
      field: z
        .literal("waiting")
        .openapi(
          fieldOf(
            "`waiting`: conversations where the customer awaits a reply.",
          ),
        ),
      value: z.literal(true).openapi({
        description: "Always `true`.",
        example: true,
      }),
    }),
    // listQuillsConversations unreadOnly=true and view=archived.
    z.object({
      field: z
        .literal("unread")
        .openapi(
          fieldOf(
            "`unread`: conversations with a customer message after the team's read mark.",
          ),
        ),
      value: z.literal(true).openapi({
        description: "Always `true`.",
        example: true,
      }),
    }),
    z.object({
      field: z
        .literal("archived")
        .openapi(fieldOf("`archived`: archived conversations.")),
      value: z.literal(true).openapi({
        description: "Always `true`.",
        example: true,
      }),
    }),
    z.object({
      field: z
        .literal("kind")
        .openapi(fieldOf("`kind`: only conversations or only tickets.")),
      value: z.enum(["conversation", "ticket"]).openapi({
        description: "Item kind. `conversation` or `ticket`.",
        example: "ticket",
      }),
    }),
    z.object({
      field: z
        .literal("ticket_type")
        .openapi(fieldOf("`ticket_type`: tickets of this category.")),
      value: z.enum(["customer", "back_office", "tracker"]).openapi({
        description:
          "Ticket category. `customer`: a request from a customer; `back_office`: internal work customers don't see; `tracker`: an issue that groups other tickets.",
        example: "customer",
      }),
    }),
    z.object({
      field: z
        .literal("ticket_status_category")
        .openapi(
          fieldOf(
            "`ticket_status_category`: tickets whose status is in this category.",
          ),
        ),
      value: z.enum(["open", "pending", "closed"]).openapi({
        description:
          "Ticket status category. `open`: waiting on the team; `pending`: waiting on someone else; `closed`: done.",
        example: "pending",
      }),
    }),
    z.object({
      field: z
        .literal("ticket_stage")
        .openapi(
          fieldOf(
            "`ticket_stage`: tickets whose status projects to this requester-facing stage.",
          ),
        ),
      value: z.string().min(1).max(64).openapi({
        description:
          "Requester-facing stage, such as `received`, `in_progress`, `awaiting_requester` or `resolved`. 1 to 64 characters.",
        example: "in_progress",
      }),
    }),
    z.object({
      field: z
        .literal("attribute")
        .openapi(
          fieldOf(
            "`attribute`: conversations whose custom attribute matches `operator` and `value`.",
          ),
        ),
      key: z.string().trim().min(1).max(100).openapi({
        description:
          "Key of the conversation attribute to compare, 1 to 100 characters after trimming.",
        example: "plan_tier",
      }),
      operator: z
        .enum([
          "eq",
          "neq",
          "contains",
          "not_contains",
          "gt",
          "gte",
          "lt",
          "lte",
          "includes_any",
          "excludes_all",
          "is_set",
          "is_empty",
        ])
        .openapi({
          description:
            "Comparison. `eq`/`neq`: equal or not equal; `contains`/`not_contains`: text contains or doesn't contain; `gt`, `gte`, `lt`, `lte`: greater or less than (or equal); `includes_any`: has any of the listed options; `excludes_all`: has none of them; `is_set`/`is_empty`: has a value or not (no `value` needed).",
          example: "eq",
        }),
      value: z
        .union([
          z.string().max(500),
          z.number(),
          z.boolean(),
          z.array(z.string().max(200)).max(50),
        ])
        .optional()
        .openapi({
          description:
            "Value to compare with: a string up to 500 characters, a number, a boolean, or an array of up to 50 strings (option IDs) for `includes_any` and `excludes_all`. Omit for `is_set` and `is_empty`.",
          example: "opt_3f6c2a9e-8b1d-4f7a-9c2e-5d4b7a1e0f93",
        }),
    }),
  ])
  .openapi({
    description:
      "One filter rule. `field` selects the rule type and the shape of `value`.",
  });
const filters = z
  .object({
    rules: z.array(rule).max(15).openapi({
      description:
        "Filter rules, up to 15. Tag, team and teammate values must name live records of this workspace (404 otherwise).",
    }),
  })
  .openapi({ description: "Filter set the view saves." });
const sortDescription =
  "Saved sort order. `recent`: latest activity first; `oldest`: earliest activity first; `created`: newest first; `waiting`: longest-waiting customer first; `priority`: highest priority first.";
// A view saves a filter set, not a search term; the sorts are the list's own.
const sort = z.enum(["recent", "oldest", "created", "waiting", "priority"]);
/** The stored rules as one closed shape: `key` and `operator` only on attribute rules. */
const ruleOut = z
  .object({
    field: z.string().openapi({
      description:
        "Rule type: `status`, `priority`, `assignee`, `team`, `product`, `tag`, `source`, `waiting`, `unread`, `archived`, `kind`, `ticket_type`, `ticket_status_category`, `ticket_stage` or `attribute`.",
      example: "status",
    }),
    key: z.string().optional().openapi({
      description: "Conversation attribute key. Only on `attribute` rules.",
      example: "plan_tier",
    }),
    operator: z.string().optional().openapi({
      description:
        "Comparison operator, such as `eq` or `includes_any`. Only on `attribute` rules.",
      example: "eq",
    }),
    value: z
      .union([z.string(), z.number(), z.boolean(), z.array(z.string())])
      .optional()
      .openapi({
        description:
          "Value the rule matches. Tag, team and teammate IDs are TypeIDs. Absent on `attribute` rules with `is_set` or `is_empty`.",
        example: "open",
      }),
  })
  .openapi({ description: "One saved filter rule." });
const view = z
  .object({
    id: z.string().openapi({
      description: "Saved view ID (TypeID).",
      example: "conversation_view_01m8rzdgxqecrb410kagt8m9wy",
    }),
    name: z.string().openapi({
      description: "View name.",
      example: "Urgent billing",
    }),
    filters: z
      .object({
        rules: z.array(ruleOut).openapi({
          description:
            "Saved filter rules. A view saved in an older format that doesn't fit the rule schema reads with no rules.",
        }),
      })
      .openapi({ description: "Saved filter set." }),
    sort: sort.nullable().openapi({
      description: `${sortDescription} Null when the view saves no sort.`,
      example: "priority",
    }),
    isShared: z.boolean().openapi({
      description:
        "Whether every teammate sees the view. False for a view private to its creator.",
      example: true,
    }),
    isPinned: z.boolean().openapi({
      description:
        "Whether the caller pinned the view. Pins are personal to each teammate.",
      example: false,
    }),
    createdByPrincipalId: z.string().nullable().openapi({
      description:
        "Principal ID (TypeID) of the teammate who created the view. Null when unknown.",
      example: "principal_01m8rzdgxqecrb4117p85yxmdw",
    }),
  })
  .openapi({ description: "A saved inbox view." });
const viewMissing =
  "The view doesn't exist, was deleted or is another teammate's private view";

/** Shared views and the caller's own private ones. */
const visible = (actor: QuillsActor) =>
  and(
    isNull(conversationViews.deletedAt),
    or(
      eq(conversationViews.isShared, true),
      eq(conversationViews.createdByPrincipalId, actor.principalId),
    ),
  );

async function loadViews(
  db: Database,
  actor: QuillsActor,
  viewId?: TypeId<"conversation_view">,
) {
  const rows = await db
    .select({
      id: conversationViews.id,
      name: conversationViews.name,
      filters: conversationViews.filters,
      sort: conversationViews.sort,
      isShared: conversationViews.isShared,
      createdByPrincipalId: conversationViews.createdByPrincipalId,
      isPinned: sql<boolean>`(${conversationViewPins.viewId} is not null)`,
    })
    .from(conversationViews)
    .leftJoin(
      conversationViewPins,
      and(
        eq(conversationViewPins.viewId, conversationViews.id),
        eq(conversationViewPins.principalId, actor.principalId),
      ),
    )
    .where(and(visible(actor), viewId && eq(conversationViews.id, viewId)))
    .orderBy(
      desc(sql`(${conversationViewPins.viewId} is not null)`),
      asc(conversationViews.name),
    )
    .limit(500);
  // Rows written before this API may not fit the rule schema: they read with no rules.
  return rows.map((row) => ({
    ...row,
    filters: filters.safeParse(row.filters).data ?? { rules: [] },
    sort: sort.safeParse(row.sort).data ?? null,
  }));
}

async function findView(
  db: Database,
  actor: QuillsActor,
  viewId: TypeId<"conversation_view">,
) {
  const [row] = await loadViews(db, actor, viewId);
  if (!row) throw notFound("View");
  return row;
}

type Rule = z.output<typeof rule>;
function canonicalRules(input: z.output<typeof filters>) {
  return input.rules.map((r): Rule => {
    const prefix = rulePrefix(r);
    if (!prefix) return r;
    const id = flexibleToTypeIdSchema(prefix).safeParse(r.value);
    if (!id.success) throw notFound("Rule value");
    return { ...r, value: id.data } as Rule;
  });
}

const rulePrefix = (r: Rule) =>
  r.field === "product" && r.value !== "unassigned"
    ? "support_product"
    : r.field === "tag"
      ? "conversation_tag"
      : r.field === "team"
        ? "team"
        : r.field === "assignee" && r.value !== "me" && r.value !== "unassigned"
          ? "principal"
          : undefined;

/**
 * Tag, team and teammate rule values must name records of this workspace (404 otherwise).
 * Returns the rules with each ID in its canonical TypeID form, the form the lists return.
 */
async function checkRules(db: Database, input: z.output<typeof filters>) {
  const rules = canonicalRules(input);
  const ids = (prefix: string) => [
    ...new Set(
      rules.flatMap((r) =>
        rulePrefix(r) === prefix ? [r.value as never] : [],
      ),
    ),
  ];
  const tagIds = ids("conversation_tag");
  const productIds = ids("support_product");
  if (productIds.length)
    requireAll(
      productIds,
      await db
        .select({ id: supportProducts.id })
        .from(supportProducts)
        .where(inArray(supportProducts.id, productIds)),
      "Rule value",
    );
  const teamIds = ids("team");
  const people = ids("principal");
  if (tagIds.length)
    requireAll(
      tagIds,
      await db
        .select({ id: conversationTags.id })
        .from(conversationTags)
        .where(
          and(
            inArray(conversationTags.id, tagIds),
            isNull(conversationTags.deletedAt),
          ),
        ),
      "Rule value",
    );
  if (teamIds.length)
    requireAll(
      teamIds,
      await db
        .select({ id: teams.id })
        .from(teams)
        .where(and(inArray(teams.id, teamIds), isNull(teams.deletedAt))),
      "Rule value",
    );
  if (people.length)
    requireAll(
      people,
      await db
        .select({ id: principal.id })
        .from(principal)
        .where(
          and(inArray(principal.id, people), isNotNull(principal.kaneoUserId)),
        ),
      "Rule value",
    );
  return { rules };
}

const viewEvent =
  (type: "conversation_view.updated" | "conversation_view.deleted") =>
  ({ params }: { params: { viewId: string } }) => ({
    type,
    entityType: "conversation_view" as const,
    entityId: params.viewId,
  });

const listViews = defineQuillsRoute({
  method: "get",
  path: "/conversation-views",
  operationId: "listQuillsConversationViews",
  summary: "List saved inbox views",
  description:
    "Lists the saved inbox views the caller can see: every shared view and the caller's own private ones. Views the caller pinned come first, then the rest, each group ordered by name. At most 500, with no pagination. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  response: z.object({
    products: productOptionsSchema,
    items: z
      .array(
        view.extend({
          conversationCount: z.number().int().nonnegative().optional().openapi({
            description:
              "For a pinned view, the conversation count visible to the caller using its supported inbox filters.",
            example: 4,
          }),
        }),
      )
      .openapi({
        description: "Visible views, pinned first, then by name.",
      }),
  }),
  responseDescription: "The saved views the caller can see",
  errors: {
    404: "Not returned by this route",
    409: "Not returned by this route",
  },
  handler: async ({ db, actor, workspaceId, actions }) => {
    const items = await loadViews(db, actor);
    const counts = await countPinnedViews(
      db,
      actor,
      workspaceId,
      actions,
      items,
    );
    return {
      products: await productOptions(db),
      items: items.map((item) => ({
        ...item,
        conversationCount: counts.get(item.id),
      })),
    };
  },
});

const createView = defineQuillsRoute({
  method: "post",
  path: "/conversation-views",
  operationId: "createQuillsConversationView",
  summary: "Save an inbox view",
  description:
    "Saves a set of inbox filter rules, and optionally a sort, as a named view created by the caller. At most 15 rules. Tag, team and teammate rule values must name live records of this workspace, and are stored as TypeIDs. The view is shared with every teammate unless `isShared` is false. Requires the `create` permission. Records a `conversation_view.created` event.",
  action: "create",
  body: z.object({
    name: z.string().trim().min(1).max(80).openapi({
      description: "View name, 1 to 80 characters after trimming.",
      example: "Urgent billing",
    }),
    filters,
    sort: sort
      .nullable()
      .default(null)
      .openapi({
        description: `${sortDescription} Null or omitted saves no sort.`,
        example: "priority",
      }),
    isShared: z.boolean().default(true).openapi({
      description:
        "Whether every teammate sees the view. `false` keeps it private to the caller. Defaults to `true`.",
      example: true,
    }),
  }),
  response: view,
  responseDescription: "The new view",
  errors: {
    404: "A tag, team or teammate that a rule names doesn't exist in this workspace",
    409: "Not returned by this route",
  },
  event: (_input, result) => ({
    type: "conversation_view.created",
    entityType: "conversation_view",
    entityId: result.id,
  }),
  handler: async ({ db, actor, body }) => {
    const [row] = await db
      .insert(conversationViews)
      .values({
        name: body.name,
        filters: await checkRules(db, body.filters),
        sort: body.sort,
        isShared: body.isShared,
        createdByPrincipalId: actor.principalId,
      })
      .returning({ id: conversationViews.id });
    return findView(db, actor, row!.id);
  },
});

const updateView = defineQuillsRoute({
  method: "patch",
  path: "/conversation-views/{viewId}",
  operationId: "updateQuillsConversationView",
  summary: "Change a saved inbox view",
  description:
    "Changes a saved view's name, rules, sort or sharing. Send at least one field; omitted fields keep their value, and `filters` replaces every rule. Any teammate who can see a shared view can change it; a private view is visible to, and changed by, its creator only. Only the creator can share or unshare a view (403 otherwise). Rule values are checked as on create. Requires the `update` permission. Records a `conversation_view.updated` event.",
  action: "update",
  params: viewParams,
  body: z
    .object({
      name: z.string().trim().min(1).max(80).optional().openapi({
        description: "New view name, 1 to 80 characters after trimming.",
        example: "Urgent billing",
      }),
      filters: filters.optional().openapi({
        description: "New filter set. Replaces every saved rule.",
      }),
      sort: sort
        .nullable()
        .optional()
        .openapi({
          description: `${sortDescription} Null removes the saved sort; omit to keep it.`,
          example: "waiting",
        }),
      isShared: z.boolean().optional().openapi({
        description:
          "Whether every teammate sees the view. Only the view's creator can change it.",
        example: false,
      }),
    })
    .refine(someField, { message: "Provide at least one field" }),
  response: view,
  responseDescription: "The updated view",
  errors: {
    404: `${viewMissing}, or a tag, team or teammate that a rule names doesn't exist in this workspace`,
    409: "Not returned by this route",
  },
  event: viewEvent("conversation_view.updated"),
  handler: async ({ db, actor, params, body }) => {
    const current = await findView(db, actor, params.viewId);
    if (
      body.isShared !== undefined &&
      body.isShared !== current.isShared &&
      current.createdByPrincipalId !== actor.principalId
    )
      throw new HTTPException(403, {
        message: "Only the creator can share or unshare a view",
      });
    await db
      .update(conversationViews)
      .set({
        name: body.name,
        filters: body.filters && (await checkRules(db, body.filters)),
        sort: body.sort,
        isShared: body.isShared,
      })
      .where(eq(conversationViews.id, current.id));
    return findView(db, actor, current.id);
  },
});

const deleteView = defineQuillsRoute({
  method: "delete",
  path: "/conversation-views/{viewId}",
  operationId: "deleteQuillsConversationView",
  summary: "Delete a saved inbox view",
  description:
    "Deletes (soft-deletes) a saved view the caller can see, and removes every teammate's pin of it. Any teammate with the permission can delete a shared view; a private view only by its creator. Requires the `delete` permission. Records a `conversation_view.deleted` event.",
  action: "delete",
  params: viewParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted view (TypeID).",
      example: "conversation_view_01m8rzdgxqecrb410kagt8m9wy",
    }),
  }),
  responseDescription: "The deleted view's ID",
  errors: {
    404: viewMissing,
    409: "Not returned by this route",
  },
  event: viewEvent("conversation_view.deleted"),
  handler: async ({ db, actor, params }) => {
    const current = await findView(db, actor, params.viewId);
    await db
      .update(conversationViews)
      .set({ deletedAt: new Date() })
      .where(eq(conversationViews.id, current.id));
    await db
      .delete(conversationViewPins)
      .where(eq(conversationViewPins.viewId, current.id));
    return { id: current.id };
  },
});

const pin = <M extends "put" | "delete">(method: M) =>
  defineQuillsRoute({
    method,
    path: "/conversation-views/{viewId}/pin",
    operationId:
      method === "put"
        ? "pinQuillsConversationView"
        : "unpinQuillsConversationView",
    summary: method === "put" ? "Pin a saved view" : "Unpin a saved view",
    description:
      method === "put"
        ? "Pins a saved view for the caller, so it lists first. Pins are personal: other teammates' lists don't change. Idempotent. Requires the `update` permission. Records no event."
        : "Unpins a saved view for the caller. Pins are personal: other teammates' lists don't change. Idempotent. Requires the `update` permission. Records no event.",
    action: "update",
    params: viewParams,
    response: view,
    responseDescription: "The view with the caller's pin state",
    errors: {
      404: viewMissing,
      409: "Not returned by this route",
    },
    event: {
      none: "A personal pin: no other teammate's view or data changes.",
    },
    handler: async ({ db, actor, params }) => {
      const current = await findView(db, actor, params.viewId);
      if (method === "put")
        await db
          .insert(conversationViewPins)
          .values({ principalId: actor.principalId, viewId: current.id })
          .onConflictDoNothing();
      else
        await db
          .delete(conversationViewPins)
          .where(
            and(
              eq(conversationViewPins.principalId, actor.principalId),
              eq(conversationViewPins.viewId, current.id),
            ),
          );
      return findView(db, actor, current.id);
    },
  });

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listViews)
  .openapi(...createView)
  .openapi(...updateView)
  .openapi(...deleteView)
  .openapi(...pin("put"))
  .openapi(...pin("delete"));
