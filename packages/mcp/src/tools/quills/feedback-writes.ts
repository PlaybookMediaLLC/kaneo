import { z } from "zod";
import { errorResult, run } from "../../utils/mcp-result.js";
import {
  id,
  postPath,
  query,
  quillsPath,
  source,
  uniqueIdArray,
  workspaceId,
  type QuillsToolContext,
} from "./shared.js";

const customFieldsSchema = z
  .record(
    z.string().max(40),
    z.union([
      z.string().max(2000),
      z.number(),
      z.boolean(),
      z.array(z.string().max(100)).max(50),
    ]),
  )
  .refine((values) => Object.keys(values).length <= 20, "At most 20 fields")
  .optional()
  .describe(
    "A string for text, select and date (YYYY-MM-DD) fields, a number, a boolean for a checkbox, and a list of options for multi-select",
  );

function registerCreatePostTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_create_post",
    {
      description:
        "Create a Albus feedback post on a board. You are the author and its first voter, or authorPrincipalId makes a customer the author and first voter (for example after a sales call; that needs the update permission), with source recorded in the post history. Without statusId the post gets the default status. customFields holds the board's custom field values, keyed by field key; each required field needs a value. Read the fields with the board settings route.",
      inputSchema: z.object({
        workspaceId,
        boardId: id("Board"),
        title: z.string().trim().min(1).max(200),
        content: z.string().trim().max(10_000).optional(),
        statusId: id("Status").optional(),
        authorPrincipalId: id("Customer (principal)").optional(),
        source,
        customFields: customFieldsSchema,
      }),
    },
    async ({
      workspaceId: ws,
      boardId,
      title,
      content,
      statusId,
      customFields,
      ...behalf
    }) =>
      run(() =>
        client.json(quillsPath(ws, "/posts"), {
          method: "POST",
          body: JSON.stringify({
            boardId,
            title,
            ...(content !== undefined && { content }),
            ...(statusId && { statusId }),
            ...(behalf.authorPrincipalId && {
              authorPrincipalId: behalf.authorPrincipalId,
            }),
            ...(behalf.source && { source: behalf.source }),
            ...(customFields && { customFields }),
          }),
        }),
      ),
  );
}

function registerAddProxyVoteTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_add_proxy_vote",
    {
      description:
        "Vote on a Albus post on behalf of a person, for example a customer who asked for it in a call. Idempotent: a person has one vote per post. The vote records you as the teammate who added it, and source. It does not subscribe the person.",
      inputSchema: z.object({
        workspaceId,
        postId: id("Post"),
        principalId: id("Person (principal)"),
        source,
      }),
    },
    async ({ workspaceId: ws, postId, principalId, source: heard }) =>
      run(() =>
        client.json(
          postPath(
            ws,
            postId,
            `/voters/${encodeURIComponent(principalId)}${query({ source: heard })}`,
          ),
          { method: "PUT" },
        ),
      ),
  );
}

function registerAddCommentTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_add_comment",
    {
      description:
        "Comment on a Albus post as yourself. isPrivate is required: true keeps the comment inside the team, false shows it to every customer who can see the post.",
      inputSchema: z.object({
        workspaceId,
        postId: id("Post"),
        content: z.string().trim().min(1).max(5000),
        isPrivate: z.boolean(),
        parentId: id("Parent comment").optional(),
      }),
    },
    async ({ workspaceId: ws, postId, content, isPrivate, parentId }) =>
      run(() =>
        client.json(postPath(ws, postId, "/comments"), {
          method: "POST",
          body: JSON.stringify({
            content,
            isPrivate,
            ...(parentId && { parentId }),
          }),
        }),
      ),
  );
}

function registerSetPostStatusTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_set_post_status",
    {
      description:
        "Set the status of a Albus post. Get the status IDs with quills_list_statuses. Followers and voters get the usual status notifications.",
      inputSchema: z.object({
        workspaceId,
        postId: id("Post"),
        statusId: id("Status"),
      }),
    },
    async ({ workspaceId: ws, postId, statusId }) =>
      run(() =>
        client.json(postPath(ws, postId, "/status"), {
          method: "PUT",
          body: JSON.stringify({ statusId }),
        }),
      ),
  );
}

function registerUpdatePostTagsTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_update_post_tags",
    {
      description:
        "Atomically add and/or remove tags on a Albus post without clobbering concurrent tag edits or soft-deleted tag history. Get tag IDs with quills_list_tags.",
      inputSchema: z.object({
        workspaceId,
        postId: id("Post"),
        addTagIds: uniqueIdArray("Tag", 50).optional(),
        removeTagIds: uniqueIdArray("Tag", 50).optional(),
      }),
    },
    async ({ workspaceId: ws, postId, addTagIds, removeTagIds }) => {
      if (!addTagIds?.length && !removeTagIds?.length) {
        return errorResult("Provide addTagIds and/or removeTagIds");
      }
      if (addTagIds?.length && removeTagIds?.length) {
        const removeSet = new Set(removeTagIds);
        if (addTagIds.some((tagId) => removeSet.has(tagId))) {
          return errorResult("addTagIds and removeTagIds cannot overlap");
        }
      }
      return run(() =>
        client.json(postPath(ws, postId, "/tags"), {
          method: "PATCH",
          body: JSON.stringify({
            ...(addTagIds && { addTagIds }),
            ...(removeTagIds && { removeTagIds }),
          }),
        }),
      );
    },
  );
}

function registerMergePostTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_merge_post",
    {
      description:
        "Merge a duplicate Albus feedback post into a canonical post. Votes and comments count on the canonical post without notifying voters. Both posts must be visible to the caller and cannot be the same post.",
      inputSchema: z.object({
        workspaceId,
        postId: id("Duplicate post"),
        canonicalPostId: id("Canonical post"),
      }),
    },
    async ({ workspaceId: ws, postId, canonicalPostId }) => {
      if (postId === canonicalPostId) {
        return errorResult("postId and canonicalPostId cannot be the same");
      }
      return run(() =>
        client.json(postPath(ws, postId, "/merge"), {
          method: "POST",
          body: JSON.stringify({ canonicalPostId }),
        }),
      );
    },
  );
}

export function registerQuillsFeedbackWriteTools(
  context: QuillsToolContext,
): void {
  registerCreatePostTool(context);
  registerAddProxyVoteTool(context);
  registerAddCommentTool(context);
  registerSetPostStatusTool(context);
  registerUpdatePostTagsTool(context);
  registerMergePostTool(context);
}
