import { and, asc, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import {
  userTagAssignments,
  userTags,
} from "../../database/quills/schema/user-tags";
import { defineQuillsRoute } from "../framework/define-route";
import { loadCustomer } from "./customer";

const tag = z
  .object({
    id: z.string().openapi({
      description: "User tag ID (TypeID).",
      example: "user_tag_01m8rz8c9mfk282ggk0brz4zvp",
    }),
    name: z.string().openapi({
      description: "Name of the tag. Unique in the workspace.",
      example: "VIP",
    }),
    color: z.string().openapi({
      description:
        "Badge color as stored, usually a `#RRGGBB` hex code. Tags created by name get `#6b7280`.",
      example: "#6b7280",
    }),
  })
  .openapi({ description: "A tag that teammates put on customers." });
const tagFields = {
  id: userTags.id,
  name: userTags.name,
  color: userTags.color,
};
const live = isNull(userTags.deletedAt);
const principalId = flexibleToTypeIdSchema("principal").openapi({
  description:
    "Principal ID of the customer. Accepts the TypeID or its UUID. Teammates and test customers are not found.",
  example: "principal_01m8rz8c9mfk282gfax7mg8256",
});

const listTags = defineQuillsRoute({
  method: "get",
  path: "/user-tags",
  operationId: "listQuillsUserTags",
  summary: "List user tags",
  description:
    "Lists the workspace's user tags that aren't deleted, sorted by name. Returns at most 500, with no paging. Requires the `read` permission.",
  action: "read",
  response: z.object({
    tags: z.array(tag).openapi({
      description: "User tags sorted by name, up to 500.",
    }),
  }),
  responseDescription: "Live user tags, up to 500",
  handler: async ({ db }) => ({
    tags: await db
      .select(tagFields)
      .from(userTags)
      .where(live)
      .orderBy(asc(userTags.name))
      .limit(500),
  }),
});

const listForPerson = defineQuillsRoute({
  method: "get",
  path: "/users/{principalId}/tags",
  operationId: "listQuillsUserTagsForPrincipal",
  summary: "List the tags on a customer",
  description:
    "Lists the tags on a customer, sorted by name, up to 500. Deleted tags are left out. Requires the `read` permission.",
  action: "read",
  params: z.object({ principalId }),
  response: z.object({
    tags: z.array(tag).openapi({
      description: "The customer's tags sorted by name, up to 500.",
    }),
  }),
  responseDescription: "The customer's tags",
  errors: {
    404: "No customer with this principal ID in the workspace; teammates and test customers are not found",
  },
  handler: async ({ db, params }) => {
    await loadCustomer(db, params.principalId);
    return {
      tags: await db
        .select(tagFields)
        .from(userTagAssignments)
        .innerJoin(userTags, eq(userTags.id, userTagAssignments.tagId))
        .where(
          and(eq(userTagAssignments.principalId, params.principalId), live),
        )
        .orderBy(asc(userTags.name))
        .limit(500),
    };
  },
});

const assignTag = defineQuillsRoute({
  method: "put",
  path: "/users/{principalId}/tags",
  operationId: "assignQuillsUserTag",
  summary: "Tag a customer by tag ID, or by name (created when missing)",
  description:
    "Puts a tag on a customer. Send `tagId` to use an existing tag, or `name` to use the tag with exactly that name; when none exists, the tag is created, or restored with its old color if it was deleted. Tagging a customer who already has the tag changes nothing. Records a `user.tagged` event, even then. Requires the `update` permission.",
  action: "update",
  params: z.object({ principalId }),
  body: z
    .object({
      tagId: flexibleToTypeIdSchema("user_tag").optional().openapi({
        description:
          "ID of an existing tag that isn't deleted. Accepts the TypeID or its UUID. Send either this or `name`, not both.",
        example: "user_tag_01m8rz8c9mfk282ggk0brz4zvp",
      }),
      name: z.string().trim().min(1).max(100).optional().openapi({
        description:
          "Name of the tag, matched exactly (including case); the tag is created when missing. 1 to 100 characters after trimming. Send either this or `tagId`, not both.",
        example: "VIP",
      }),
    })
    .refine((b) => Boolean(b.tagId) !== Boolean(b.name), "Send tagId or name"),
  response: tag,
  responseDescription: "The assigned tag",
  errors: {
    404: "No customer with this principal ID in the workspace, or no tag with `tagId` that isn't deleted",
  },
  event: ({ params }, result) => ({
    type: "user.tagged",
    entityType: "principal",
    entityId: params.principalId,
    payload: { tagId: result.id },
  }),
  handler: async ({ db, params, body }) => {
    await loadCustomer(db, params.principalId);
    let [found] = await db
      .select(tagFields)
      .from(userTags)
      .where(
        and(
          body.tagId
            ? eq(userTags.id, body.tagId)
            : eq(userTags.name, body.name!),
          live,
        ),
      )
      .limit(1);
    if (!found && body.tagId)
      throw new HTTPException(404, { message: "Tag not found" });
    // A soft-deleted tag of the same name comes back (the name is unique per workspace).
    found ??= (
      await db
        .insert(userTags)
        .values({ name: body.name! })
        .onConflictDoUpdate({
          target: [userTags.workspaceId, userTags.name],
          set: { deletedAt: null },
        })
        .returning(tagFields)
    )[0]!;
    await db
      .insert(userTagAssignments)
      .values({ principalId: params.principalId, tagId: found.id })
      .onConflictDoNothing();
    return found;
  },
});

const removeTag = defineQuillsRoute({
  method: "delete",
  path: "/users/{principalId}/tags/{tagId}",
  operationId: "removeQuillsUserTag",
  summary: "Remove a tag from a customer",
  description:
    "Removes a tag from a customer. The tag itself is kept. Records a `user.untagged` event, even when the customer didn't have the tag. Requires the `update` permission.",
  action: "update",
  params: z.object({
    principalId,
    tagId: flexibleToTypeIdSchema("user_tag").openapi({
      description:
        "ID of the tag to remove. Accepts the TypeID or its UUID. A deleted tag is still found.",
      example: "user_tag_01m8rz8c9mfk282ggk0brz4zvp",
    }),
  }),
  response: z.object({
    removed: z.boolean().openapi({
      description:
        "Whether the customer had the tag. `false` means nothing changed.",
      example: true,
    }),
  }),
  responseDescription: "Whether the tag was on the customer",
  errors: {
    404: "No customer with this principal ID, or no tag with this ID, in the workspace",
  },
  event: ({ params }) => ({
    type: "user.untagged",
    entityType: "principal",
    entityId: params.principalId,
    payload: { tagId: params.tagId },
  }),
  handler: async ({ db, params }) => {
    await loadCustomer(db, params.principalId);
    const [found] = await db
      .select({ id: userTags.id })
      .from(userTags)
      .where(eq(userTags.id, params.tagId))
      .limit(1);
    if (!found) throw new HTTPException(404, { message: "Tag not found" });
    const rows = await db
      .delete(userTagAssignments)
      .where(
        and(
          eq(userTagAssignments.principalId, params.principalId),
          eq(userTagAssignments.tagId, params.tagId),
        ),
      )
      .returning({ tagId: userTagAssignments.tagId });
    return { removed: rows.length > 0 };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listTags)
  .openapi(...listForPerson)
  .openapi(...assignTag)
  .openapi(...removeTag);
