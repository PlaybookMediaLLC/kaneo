import { and, asc, eq, isNull, ne, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { PostTagId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { postTags } from "../../database/quills/schema/boards";
import {
  defineQuillsRoute,
  type AnyQuillsRoute,
} from "../framework/define-route";
import { hexColor, page, pageQuery, someField } from "./schemas";

type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];

const aiPromptNote =
  "Matching rule for AI auto-tagging: a plain-language description of the posts that this tag fits";
const isPublicNote =
  "Whether customers see the tag. False makes it internal: portal and widget viewers never see it in filter lists or on posts, while teammates see every tag.";

const tag = z
  .object({
    id: z.string().openapi({
      description: "Post tag ID",
      example: "post_tag_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
    name: z.string().openapi({
      description: "Tag name, unique in the workspace without regard to case",
      example: "Integrations",
    }),
    color: z.string().openapi({
      description: "Color as a six-digit hex code in `#RRGGBB` form",
      example: "#6b7280",
    }),
    description: z.string().nullable().openapi({
      description: "Tag description, or null when the tag has none",
      example: "Requests about third-party integrations",
    }),
    aiPrompt: z
      .string()
      .nullable()
      .openapi({
        description: `${aiPromptNote}. Null when none is set.`,
        example: "Posts that ask for a connection to another tool",
      }),
    isPublic: z.boolean().openapi({ description: isPublicNote }),
    createdAt: responseTimestamp.openapi({
      description: "When the tag was created",
      example: "2026-11-18T14:32:05.000Z",
    }),
  })
  .openapi("QuillsTag");
const columns = {
  id: postTags.id,
  name: postTags.name,
  color: postTags.color,
  description: postTags.description,
  aiPrompt: postTags.aiPrompt,
  isPublic: postTags.isPublic,
  createdAt: postTags.createdAt,
};
const params = z.object({
  tagId: flexibleToTypeIdSchema("post_tag").openapi({
    description: "Post tag ID",
    example: "post_tag_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const fields = {
  name: z.string().trim().min(1).max(50),
  description: z.string().trim().max(200),
  aiPrompt: z.string().trim().max(500),
};
const live = (id: PostTagId) =>
  and(eq(postTags.id, id), isNull(postTags.deletedAt));
const notFound = () => new HTTPException(404, { message: "Tag not found" });
const duplicate = (name: string) =>
  new HTTPException(409, { message: `A tag named "${name}" already exists` });

/** Names are unique without regard to case, also against deleted tags. */
async function assertUniqueName(db: Db, name: string, except?: PostTagId) {
  const [found] = await db
    .select({ id: postTags.id })
    .from(postTags)
    .where(
      and(
        sql`lower(${postTags.name}) = lower(${name})`,
        except ? ne(postTags.id, except) : undefined,
      ),
    )
    .limit(1);
  if (found) throw duplicate(name);
}

const listTags = defineQuillsRoute({
  method: "get",
  path: "/tags",
  operationId: "listQuillsTags",
  summary: "List post tags",
  description:
    "Lists the workspace's live post tags, public and internal, sorted by name. Uses offset paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object(pageQuery),
  response: z.object({
    tags: z
      .array(tag)
      .openapi({ description: "Tags on this page, sorted by name" }),
    nextOffset: z.number().nullable().openapi({
      description:
        "Offset to request the next page with, or null on the last page",
      example: 50,
    }),
  }),
  responseDescription: "Tags ordered by name",
  handler: async ({ db, query }) => {
    const rows = await db
      .select(columns)
      .from(postTags)
      .where(isNull(postTags.deletedAt))
      .orderBy(asc(postTags.name), asc(postTags.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    const { items, nextOffset } = page(rows, query);
    return { tags: items, nextOffset };
  },
});

const getTag = defineQuillsRoute({
  method: "get",
  path: "/tags/{tagId}",
  operationId: "getQuillsTag",
  summary: "Get a post tag",
  description: "Gets one live post tag. Requires the `quills:read` permission.",
  action: "read",
  params,
  response: tag,
  responseDescription: "The tag",
  errors: { 404: "Tag not found or deleted" },
  handler: async ({ db, params }) => {
    const [row] = await db
      .select(columns)
      .from(postTags)
      .where(live(params.tagId));
    if (!row) throw notFound();
    return row;
  },
});

const createTag = defineQuillsRoute({
  method: "post",
  path: "/tags",
  operationId: "createQuillsTag",
  summary: "Create a post tag",
  description:
    "Creates a post tag. Names are unique without regard to case, also against deleted tags. Records a `tag.created` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    name: fields.name.openapi({
      description:
        "Tag name, unique in the workspace without regard to case. Leading and trailing spaces are removed.",
      example: "Integrations",
    }),
    color: hexColor.default("#6b7280"),
    description: fields.description.optional().openapi({
      description: "Tag description. An empty string stores none.",
      example: "Requests about third-party integrations",
    }),
    aiPrompt: fields.aiPrompt.optional().openapi({
      description: `${aiPromptNote}. An empty string stores none.`,
      example: "Posts that ask for a connection to another tool",
    }),
    isPublic: z
      .boolean()
      .optional()
      .openapi({ description: `${isPublicNote} Defaults to true.` }),
  }),
  response: tag,
  responseDescription: "The created tag",
  errors: {
    409: "A tag with this name exists, including a deleted one, ignoring case",
  },
  event: (_input, result) => ({
    type: "tag.created",
    entityType: "tag",
    entityId: result.id,
  }),
  handler: async ({ db, body }) => {
    await assertUniqueName(db, body.name);
    const [row] = await db
      .insert(postTags)
      .values({
        name: body.name,
        color: body.color,
        description: body.description || null,
        aiPrompt: body.aiPrompt || null,
        isPublic: body.isPublic ?? true,
      })
      .onConflictDoNothing()
      .returning(columns);
    if (!row) throw duplicate(body.name);
    return row;
  },
});

const updateTag = defineQuillsRoute({
  method: "patch",
  path: "/tags/{tagId}",
  operationId: "updateQuillsTag",
  summary: "Update a post tag",
  description:
    "Changes the fields that the body names; at least one is required. Records a `tag.updated` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params,
  body: z
    .object({
      name: fields.name.optional().openapi({
        description:
          "New tag name, unique in the workspace without regard to case. Leading and trailing spaces are removed.",
        example: "Integrations",
      }),
      color: hexColor.optional(),
      description: fields.description.nullable().optional().openapi({
        description: "New tag description. Null or an empty string removes it.",
        example: "Requests about third-party integrations",
      }),
      aiPrompt: fields.aiPrompt
        .nullable()
        .optional()
        .openapi({
          description: `${aiPromptNote}. Null or an empty string removes it.`,
          example: "Posts that ask for a connection to another tool",
        }),
      isPublic: z.boolean().optional().openapi({ description: isPublicNote }),
    })
    .refine(someField, "Change at least one field"),
  response: tag,
  responseDescription: "The updated tag",
  errors: {
    404: "Tag not found or deleted",
    409: "Another tag has this name, including a deleted one, ignoring case",
  },
  event: ({ params }) => ({
    type: "tag.updated",
    entityType: "tag",
    entityId: params.tagId,
  }),
  handler: async ({ db, params, body }) => {
    if (body.name !== undefined)
      await assertUniqueName(db, body.name, params.tagId);
    const [row] = await db
      .update(postTags)
      .set({
        name: body.name,
        color: body.color,
        description:
          body.description === undefined ? undefined : body.description || null,
        aiPrompt:
          body.aiPrompt === undefined ? undefined : body.aiPrompt || null,
        isPublic: body.isPublic,
      })
      .where(live(params.tagId))
      .returning(columns);
    if (!row) throw notFound();
    return row;
  },
});

// Soft delete, as in the source: assignments stay so the history of a post keeps its tags.
const deleteTag = defineQuillsRoute({
  method: "delete",
  path: "/tags/{tagId}",
  operationId: "deleteQuillsTag",
  summary: "Delete a post tag",
  description:
    "Soft-deletes a post tag. Posts keep their assignments, so a post's history still shows the tag, and the name stays reserved. Records a `tag.deleted` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted tag",
      example: "post_tag_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
  }),
  responseDescription: "The deleted tag",
  errors: { 404: "Tag not found or already deleted" },
  event: ({ params }) => ({
    type: "tag.deleted",
    entityType: "tag",
    entityId: params.tagId,
  }),
  handler: async ({ db, params }) => {
    const [row] = await db
      .update(postTags)
      .set({ deletedAt: new Date() })
      .where(live(params.tagId))
      .returning({ id: postTags.id });
    if (!row) throw notFound();
    return row;
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listTags)
  .openapi(...getTag)
  .openapi(...createTag)
  .openapi(...updateTag)
  .openapi(...deleteTag);
