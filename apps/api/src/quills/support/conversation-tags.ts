import { and, asc, eq, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import {
  conversations,
  conversationTagAssignments,
  conversationTags,
} from "../../database/quills/schema/conversation";
import { macros } from "../../database/quills/schema/macros";
import { workflows } from "../../database/quills/schema/workflows";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { hexColor, someField } from "../feedback/schemas";
import {
  conflict,
  conversationParams,
  findConversation,
  notFound,
  notTestConversation,
  uniqueConflict,
} from "./conversation-model";
import { attachTag, resolveLiveTag } from "./conversation-ops";

const tagParams = z.object({
  tagId: flexibleToTypeIdSchema("conversation_tag").openapi({
    description: "Conversation tag ID. Accepts the TypeID or its UUID.",
    example: "conversation_tag_01m8rzdgxpecrb40zvgem6jqmt",
  }),
});
const name = z.string().trim().min(1).max(50).openapi({
  description:
    "Tag name, 1 to 50 characters after trimming. Names are unique in the workspace regardless of case among live tags, and exactly among archived ones.",
  example: "Billing",
});
const tag = z
  .object({
    id: z.string().openapi({
      description: "Conversation tag ID (TypeID).",
      example: "conversation_tag_01m8rzdgxpecrb40zvgem6jqmt",
    }),
    name: z.string().openapi({
      description: "Tag name as shown to teammates.",
      example: "Billing",
    }),
    color: z.string().openapi({
      description: "Badge color as a six-digit hex code in `#RRGGBB` form.",
      example: "#6b7280",
    }),
  })
  .openapi({ description: "A conversation tag." });
const tagMissing = "The tag doesn't exist in this workspace";
const tagReferenced =
  "A live workflow or a macro uses the tag; the message names it. Update it first";
const tagFields = {
  id: conversationTags.id,
  name: conversationTags.name,
  color: conversationTags.color,
};
type TagId = TypeId<"conversation_tag">;

const tagEvent =
  (
    type:
      | "conversation_tag.updated"
      | "conversation_tag.archived"
      | "conversation_tag.restored"
      | "conversation_tag.deleted",
  ) =>
  ({ params }: { params: { tagId: string } }) => ({
    type,
    entityType: "conversation_tag" as const,
    entityId: params.tagId,
  });

async function findTag(db: Database, id: TagId) {
  const [row] = await db
    .select({ ...tagFields, deletedAt: conversationTags.deletedAt })
    .from(conversationTags)
    .where(eq(conversationTags.id, id));
  if (!row) throw notFound("Tag");
  return row;
}

/** Live workflows and macros store tag IDs in their JSON; a referenced tag cannot be archived or deleted. */
async function assertUnreferenced(db: Database, id: TagId) {
  const needle = `%${id}%`;
  const [workflow] = await db
    .select({ name: workflows.name })
    .from(workflows)
    .where(
      and(
        eq(workflows.status, "live"),
        isNull(workflows.deletedAt),
        sql`${workflows.graph}::text like ${needle}`,
      ),
    )
    .limit(1);
  const [macro] = await db
    .select({ name: macros.name })
    .from(macros)
    .where(
      and(
        isNull(macros.deletedAt),
        sql`${macros.actions}::text like ${needle}`,
      ),
    )
    .limit(1);
  const user = workflow
    ? `workflow "${workflow.name}"`
    : macro && `macro "${macro.name}"`;
  if (user) throw conflict(`This tag is used by ${user}. Update it first.`);
}

/** Tags with the real (not test) conversations that carry them; `open` counts open ones only. */
const withCounts = (db: Database, open: boolean) =>
  db
    .select({
      ...tagFields,
      count: sql<number>`count(${conversations.id})::int`,
      archived: sql<boolean>`(${conversationTags.deletedAt} is not null)`,
    })
    .from(conversationTags)
    .leftJoin(
      conversationTagAssignments,
      eq(conversationTagAssignments.conversationTagId, conversationTags.id),
    )
    .leftJoin(
      conversations,
      and(
        eq(conversations.id, conversationTagAssignments.conversationId),
        open ? eq(conversations.status, "open") : undefined,
        notTestConversation,
      ),
    )
    .groupBy(
      conversationTags.id,
      conversationTags.name,
      conversationTags.color,
      conversationTags.deletedAt,
    )
    .orderBy(asc(conversationTags.name))
    .limit(1000)
    .$dynamic();

const listTags = defineQuillsRoute({
  method: "get",
  path: "/conversation-tags",
  operationId: "listQuillsConversationTags",
  summary: "List conversation tags",
  description:
    "Lists the workspace's live (not archived) conversation tags, ordered by name, at most 1,000 with no pagination. With `counts=true`, each tag also carries the number of open conversations that have it, excluding test customers' conversations. Requires the `read` permission.",
  action: "read",
  query: z.object({
    counts: z.enum(["true", "false"]).default("false").openapi({
      description:
        "Whether to count open conversations per tag. `true`: fill in `count`; `false`: leave `count` null, which is faster. Defaults to `false`.",
      example: "true",
    }),
  }),
  response: z.object({
    items: z
      .array(
        tag.extend({
          count: z.number().nullable().openapi({
            description:
              "Number of open conversations with this tag, excluding test customers' conversations. Null unless `counts=true`.",
            example: 12,
          }),
        }),
      )
      .openapi({ description: "Live tags, ordered by name." }),
  }),
  responseDescription: "The live conversation tags",
  errors: {
    404: "Not returned by this route",
    409: "Not returned by this route",
  },
  handler: async ({ db, query }) => {
    const live = isNull(conversationTags.deletedAt);
    // The picker asks without counts: no join at all.
    if (query.counts !== "true")
      return {
        items: (
          await db
            .select(tagFields)
            .from(conversationTags)
            .where(live)
            .orderBy(asc(conversationTags.name))
            .limit(1000)
        ).map((row) => ({ ...row, count: null })),
      };
    return { items: await withCounts(db, true).where(live) };
  },
});

const tagUsage = defineQuillsRoute({
  method: "get",
  path: "/conversation-tags/usage",
  operationId: "listQuillsConversationTagUsage",
  summary: "List every conversation tag with its usage",
  description:
    "Lists every conversation tag of the workspace, archived ones included, with the number of conversations in any status that have it (test customers' conversations aren't counted). Ordered by name, at most 1,000 with no pagination. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    items: z
      .array(
        tag.extend({
          count: z.number().openapi({
            description:
              "Number of conversations in any status that have the tag, excluding test customers' conversations.",
            example: 48,
          }),
          archived: z.boolean().openapi({
            description:
              "Whether the tag is archived. An archived tag is hidden from pickers and lists, and its name stays reserved.",
            example: false,
          }),
        }),
      )
      .openapi({ description: "Every tag, archived ones included, by name." }),
  }),
  responseDescription: "Every conversation tag with its usage",
  errors: {
    404: "Not returned by this route",
    409: "Not returned by this route",
  },
  handler: async ({ db }) => ({ items: await withCounts(db, false) }),
});

const createTag = defineQuillsRoute({
  method: "post",
  path: "/conversation-tags",
  operationId: "createQuillsConversationTag",
  summary: "Create a conversation tag, or reuse one with the same name",
  description:
    "Creates a conversation tag. Idempotent by name: when a live tag already has the name in any case, it's returned unchanged with `created: false` and its color isn't updated. An archived tag with exactly this name is restored with the given color instead of creating a new one. Requires the `manage_settings` permission. Records a `conversation_tag.created` event when `created` is true.",
  action: "manage_settings",
  body: z.object({
    name,
    color: hexColor.default("#6b7280").openapi({
      description:
        "Badge color as a six-digit hex code in `#RRGGBB` form. Defaults to `#6b7280` (gray).",
      example: "#2563eb",
    }),
  }),
  response: tag.extend({
    created: z.boolean().openapi({
      description:
        "Whether this request created the tag or restored an archived one. False when a live tag with the same name was returned.",
      example: true,
    }),
  }),
  responseDescription: "The new, restored or existing tag",
  errors: {
    404: "Not returned by this route",
    409: "A concurrent request created a tag with the same name in another case",
  },
  event: (_input, result) =>
    result.created && {
      type: "conversation_tag.created",
      entityType: "conversation_tag",
      entityId: result.id,
    },
  handler: async ({ db, body }) => {
    const [live] = await db
      .select(tagFields)
      .from(conversationTags)
      .where(
        and(
          isNull(conversationTags.deletedAt),
          sql`lower(${conversationTags.name}) = ${body.name.toLowerCase()}`,
        ),
      )
      .limit(1);
    if (live) return { ...live, created: false };
    // The name is unique per workspace across archived rows: an archived tag comes back. A
    // concurrent create of the same name in another case meets the live-name index: 409.
    const [row] = await db
      .insert(conversationTags)
      .values({ name: body.name, color: body.color })
      .onConflictDoUpdate({
        target: [conversationTags.workspaceId, conversationTags.name],
        set: { deletedAt: null, color: body.color },
      })
      .returning(tagFields)
      .catch(uniqueConflict("A tag with that name already exists"));
    return { ...row!, created: true };
  },
});

const updateTag = defineQuillsRoute({
  method: "patch",
  path: "/conversation-tags/{tagId}",
  operationId: "updateQuillsConversationTag",
  summary: "Rename or recolor a conversation tag",
  description:
    "Renames or recolors a live conversation tag. Send at least one of `name` and `color`. Conversations, workflows and macros reference the tag by ID, so they follow the change. Requires the `manage_settings` permission. Records a `conversation_tag.updated` event.",
  action: "manage_settings",
  params: tagParams,
  body: z
    .object({
      name: name.optional(),
      color: hexColor.optional().openapi({
        description:
          "New badge color as a six-digit hex code in `#RRGGBB` form. Omit to keep the current color.",
        example: "#16a34a",
      }),
    })
    .refine(someField, { message: "Provide a name or color" }),
  response: tag,
  responseDescription: "The updated tag",
  errors: {
    404: "The tag doesn't exist in this workspace or is archived",
    409: "Another tag already uses the name (any case among live tags, exactly among archived ones)",
  },
  event: tagEvent("conversation_tag.updated"),
  handler: async ({ db, params, body }) => {
    const current = await findTag(db, params.tagId);
    if (current.deletedAt) throw notFound("Tag");
    if (body.name !== undefined) {
      const [taken] = await db
        .select({ id: conversationTags.id })
        .from(conversationTags)
        .where(
          and(
            ne(conversationTags.id, current.id),
            or(
              eq(conversationTags.name, body.name),
              and(
                isNull(conversationTags.deletedAt),
                sql`lower(${conversationTags.name}) = ${body.name.toLowerCase()}`,
              ),
            ),
          ),
        )
        .limit(1);
      if (taken) throw conflict("A tag with that name already exists");
    }
    const [row] = await db
      .update(conversationTags)
      .set({ name: body.name, color: body.color })
      .where(eq(conversationTags.id, current.id))
      .returning(tagFields)
      .catch(uniqueConflict("A tag with that name already exists"));
    return row!;
  },
});

const archiveTag = defineQuillsRoute({
  method: "delete",
  path: "/conversation-tags/{tagId}",
  operationId: "archiveQuillsConversationTag",
  summary: "Archive a conversation tag",
  description:
    "Archives (soft-deletes) a live conversation tag. It leaves pickers and lists, and conversations stop showing it, but their assignments are kept and come back if the tag is restored. The name stays reserved. Refused while a live workflow or any macro uses the tag. Requires the `manage_settings` permission. Records a `conversation_tag.archived` event.",
  action: "manage_settings",
  params: tagParams,
  response: tag,
  responseDescription: "The archived tag",
  errors: {
    404: "The tag doesn't exist in this workspace or is already archived",
    409: tagReferenced,
  },
  event: tagEvent("conversation_tag.archived"),
  handler: async ({ db, params }) => {
    const current = await findTag(db, params.tagId);
    if (current.deletedAt) throw notFound("Tag");
    await assertUnreferenced(db, current.id);
    const [row] = await db
      .update(conversationTags)
      .set({ deletedAt: new Date() })
      .where(
        and(
          eq(conversationTags.id, current.id),
          isNull(conversationTags.deletedAt),
        ),
      )
      .returning(tagFields);
    if (!row) throw notFound("Tag");
    return row;
  },
});

const restoreTag = defineQuillsRoute({
  method: "post",
  path: "/conversation-tags/{tagId}/restore",
  operationId: "restoreQuillsConversationTag",
  summary: "Restore an archived conversation tag",
  description:
    "Restores an archived conversation tag with its name and color. Conversations that had it show it again. Requires the `manage_settings` permission. Records a `conversation_tag.restored` event.",
  action: "manage_settings",
  params: tagParams,
  response: tag,
  responseDescription: "The restored tag",
  errors: {
    404: "The tag doesn't exist in this workspace or isn't archived",
    409: "A live tag already uses this name in another case",
  },
  event: tagEvent("conversation_tag.restored"),
  handler: async ({ db, params }) => {
    const current = await findTag(db, params.tagId);
    if (!current.deletedAt) throw notFound("Archived tag");
    // A live tag that differs only in case took the name while this one was archived.
    const [taken] = await db
      .select({ id: conversationTags.id })
      .from(conversationTags)
      .where(
        and(
          isNull(conversationTags.deletedAt),
          sql`lower(${conversationTags.name}) = ${current.name.toLowerCase()}`,
        ),
      )
      .limit(1);
    if (taken) throw conflict("A live tag already uses this name");
    const [row] = await db
      .update(conversationTags)
      .set({ deletedAt: null })
      .where(
        and(
          eq(conversationTags.id, current.id),
          isNotNull(conversationTags.deletedAt),
        ),
      )
      .returning(tagFields)
      .catch(uniqueConflict("A live tag already uses this name"));
    if (!row) throw notFound("Archived tag");
    return row;
  },
});

const deleteTag = defineQuillsRoute({
  method: "delete",
  path: "/conversation-tags/{tagId}/permanent",
  operationId: "deleteQuillsConversationTag",
  summary: "Delete an archived conversation tag for good",
  description:
    "Permanently deletes an archived conversation tag and removes it from every conversation. This can't be undone, and it frees the name. Archive the tag first. Refused while a live workflow or any macro uses the tag. Requires the `manage_settings` permission. Records a `conversation_tag.deleted` event.",
  action: "manage_settings",
  params: tagParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted tag (TypeID).",
      example: "conversation_tag_01m8rzdgxpecrb40zvgem6jqmt",
    }),
  }),
  responseDescription: "The deleted tag's ID",
  errors: {
    404: tagMissing,
    409: "The tag isn't archived yet, or a live workflow or a macro uses it; the message says which",
  },
  event: tagEvent("conversation_tag.deleted"),
  handler: async ({ db, params }) => {
    const current = await findTag(db, params.tagId);
    if (!current.deletedAt)
      throw conflict("Archive the tag before deleting it for good");
    await assertUnreferenced(db, current.id);
    await db
      .delete(conversationTags)
      .where(eq(conversationTags.id, current.id));
    return { id: current.id };
  },
});

const tagsOf = (db: Database, conversationId: TypeId<"conversation">) =>
  db
    .select(tagFields)
    .from(conversationTagAssignments)
    .innerJoin(
      conversationTags,
      eq(conversationTags.id, conversationTagAssignments.conversationTagId),
    )
    .where(
      and(
        eq(conversationTagAssignments.conversationId, conversationId),
        isNull(conversationTags.deletedAt),
      ),
    )
    .orderBy(asc(conversationTags.name));

const assignmentResult = z.object({
  conversationId: z.string().openapi({
    description: "Conversation ID (TypeID).",
    example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
  }),
  changed: z.boolean().openapi({
    description:
      "Whether the request added or removed the tag. False when the conversation already had it (add) or didn't have it (remove).",
    example: true,
  }),
  tags: z.array(tag).openapi({
    description:
      "The conversation's live tags after the request, ordered by name. Archived tags are left out.",
  }),
});
const assignmentEvent = (
  { params }: { params: { conversationId: string } },
  result: { changed: boolean },
) =>
  result.changed && {
    type: "conversation.tags_changed" as const,
    entityType: "conversation" as const,
    entityId: params.conversationId,
  };

const addTag = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/tags",
  operationId: "addQuillsConversationTag",
  summary: "Tag a conversation",
  description:
    "Adds a live tag to a conversation. Idempotent: tagging a conversation that already has the tag changes nothing (`changed: false`). To tag with a new name, create the tag first. Requires the `update` permission. Records a `conversation.tags_changed` event when something changed.",
  action: "update",
  params: conversationParams,
  body: z.object({
    tagId: flexibleToTypeIdSchema("conversation_tag").openapi({
      description: "ID of the live tag to add. Accepts the TypeID or its UUID.",
      example: "conversation_tag_01m8rzdgxpecrb40zvgem6jqmt",
    }),
  }),
  response: assignmentResult,
  responseDescription: "The conversation's tags after the request",
  errors: {
    404: "The conversation doesn't exist in this workspace, or the tag doesn't exist or is archived",
    409: "Not returned by this route",
  },
  event: assignmentEvent,
  handler: async ({ db, params, body }) => {
    const conversation = await findConversation(db, params.conversationId);
    const tagId = await resolveLiveTag(db, body.tagId);
    const changed = await attachTag(db, conversation, tagId);
    return {
      conversationId: conversation.id,
      changed,
      tags: await tagsOf(db, conversation.id),
    };
  },
});

const removeTag = defineQuillsRoute({
  method: "delete",
  path: "/conversations/{conversationId}/tags/{tagId}",
  operationId: "removeQuillsConversationTag",
  summary: "Remove a tag from a conversation",
  description:
    "Removes a tag from a conversation. The tag may be archived. Idempotent: removing a tag the conversation doesn't have changes nothing (`changed: false`). Requires the `update` permission. Records a `conversation.tags_changed` event when something changed.",
  action: "update",
  params: conversationParams.extend(tagParams.shape),
  response: assignmentResult,
  responseDescription: "The conversation's tags after the request",
  errors: {
    404: "The conversation or the tag doesn't exist in this workspace",
    409: "Not returned by this route",
  },
  event: assignmentEvent,
  handler: async ({ db, params }) => {
    const conversation = await findConversation(db, params.conversationId);
    const current = await findTag(db, params.tagId);
    const removed = await db
      .delete(conversationTagAssignments)
      .where(
        and(
          eq(conversationTagAssignments.conversationId, conversation.id),
          eq(conversationTagAssignments.conversationTagId, current.id),
        ),
      )
      .returning({ id: conversationTagAssignments.conversationTagId });
    return {
      conversationId: conversation.id,
      changed: removed.length > 0,
      tags: await tagsOf(db, conversation.id),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listTags)
  .openapi(...tagUsage)
  .openapi(...createTag)
  .openapi(...updateTag)
  .openapi(...archiveTag)
  .openapi(...restoreTag)
  .openapi(...deleteTag)
  .openapi(...addTag)
  .openapi(...removeTag);
