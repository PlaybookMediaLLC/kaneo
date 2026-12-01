import { z } from "zod";
import { errorResult, run } from "../../utils/mcp-result.js";
import {
  id,
  page,
  postPath,
  query,
  quillsPath,
  readOnly,
  source,
  uniqueIdArray,
  workspaceId,
  type QuillsToolContext,
} from "./shared.js";

export function registerQuillsFeedbackTools({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_list_boards",
    {
      ...readOnly,
      description:
        "List the Quills feedback boards that you can see in a workspace, with their IDs.",
      inputSchema: z.object({ workspaceId, ...page }),
    },
    async ({ workspaceId: ws, limit, offset }) =>
      run(() =>
        client.json(quillsPath(ws, `/boards${query({ limit, offset })}`)),
      ),
  );

  registerTool(
    "quills_list_statuses",
    {
      ...readOnly,
      description:
        "List the Quills post statuses of a workspace, with their IDs. quills_set_post_status takes one of these IDs.",
      inputSchema: z.object({ workspaceId, ...page }),
    },
    async ({ workspaceId: ws, limit, offset }) =>
      run(() =>
        client.json(quillsPath(ws, `/statuses${query({ limit, offset })}`)),
      ),
  );

  registerTool(
    "quills_list_tags",
    {
      ...readOnly,
      description:
        "List the Quills post tags of a workspace, with their IDs. Use these IDs with quills_list_posts or quills_update_post_tags.",
      inputSchema: z.object({ workspaceId, ...page }),
    },
    async ({ workspaceId: ws, limit, offset }) =>
      run(() =>
        client.json(quillsPath(ws, `/tags${query({ limit, offset })}`)),
      ),
  );

  registerTool(
    "quills_list_posts",
    {
      ...readOnly,
      description:
        "List or search Quills feedback posts that you can see, with each post's demand (voters, companies, their monthly revenue) and team score. Filter by board, status, tag, minimum votes, minimum revenue of the voters' companies (in cents), a voter segment or a minimum team score; search matches the title and the content. Sort by newest, oldest, votes, revenue (mrr), RICE, team score, trending or stale. Merged and test-customer posts are left out.",
      inputSchema: z.object({
        workspaceId,
        boardId: id("Board").optional(),
        statusId: id("Status").optional(),
        tagId: id("Tag").optional(),
        search: z.string().trim().min(1).max(200).optional(),
        sort: z
          .enum([
            "newest",
            "oldest",
            "votes",
            "mrr",
            "rice",
            "score",
            "trending",
            "stale",
          ])
          .optional(),
        minVotes: z.number().int().min(0).max(1_000_000).optional(),
        minMrrCents: z.number().int().min(0).max(2_147_483_647).optional(),
        segmentId: id("Segment").optional(),
        minScore: z.number().int().min(-9999).max(9999).optional(),
        cursor: id("Post cursor").optional(),
        limit: page.limit,
      }),
    },
    async (args) =>
      run(() =>
        client.json(
          quillsPath(
            args.workspaceId,
            `/posts${query({
              boardIds: args.boardId,
              statusIds: args.statusId,
              tagIds: args.tagId,
              search: args.search,
              sort: args.sort,
              minVotes: args.minVotes,
              minMrrCents: args.minMrrCents,
              segmentIds: args.segmentId,
              minScore: args.minScore,
              cursor: args.cursor,
              limit: args.limit,
            })}`,
          ),
        ),
      ),
  );

  registerTool(
    "quills_get_post",
    {
      ...readOnly,
      description:
        "Get one Quills feedback post, with its tags, its custom field values (internal ones included), whether you voted, and the page and browser that the widget sent with it.",
      inputSchema: z.object({ workspaceId, postId: id("Post") }),
    },
    async ({ workspaceId: ws, postId }) =>
      run(() => client.json(postPath(ws, postId))),
  );

  registerTool(
    "quills_create_post",
    {
      description:
        "Create a Quills feedback post on a board. You are the author and its first voter, or authorPrincipalId makes a customer the author and first voter (for example after a sales call; that needs the update permission), with source recorded in the post history. Without statusId the post gets the default status. customFields holds the board's custom field values, keyed by field key; each required field needs a value. Read the fields with the board settings route.",
      inputSchema: z.object({
        workspaceId,
        boardId: id("Board"),
        title: z.string().trim().min(1).max(200),
        content: z.string().trim().max(10_000).optional(),
        statusId: id("Status").optional(),
        authorPrincipalId: id("Customer (principal)").optional(),
        source,
        customFields: z
          .record(
            z.string().max(40),
            z.union([
              z.string().max(2000),
              z.number(),
              z.boolean(),
              z.array(z.string().max(100)).max(50),
            ]),
          )
          .refine(
            (values) => Object.keys(values).length <= 20,
            "At most 20 fields",
          )
          .optional()
          .describe(
            "A string for text, select and date (YYYY-MM-DD) fields, a number, a boolean for a checkbox, and a list of options for multi-select",
          ),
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

  registerTool(
    "quills_add_proxy_vote",
    {
      description:
        "Vote on a Quills post on behalf of a person, for example a customer who asked for it in a call. Idempotent: a person has one vote per post. The vote records you as the teammate who added it, and source. It does not subscribe the person.",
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

  registerTool(
    "quills_add_comment",
    {
      description:
        "Comment on a Quills post as yourself. isPrivate is required: true keeps the comment inside the team, false shows it to every customer who can see the post.",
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

  registerTool(
    "quills_set_post_status",
    {
      description:
        "Set the status of a Quills post. Get the status IDs with quills_list_statuses. Followers and voters get the usual status notifications.",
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

  registerTool(
    "quills_update_post_tags",
    {
      description:
        "Atomically add and/or remove tags on a Quills post without clobbering concurrent tag edits or soft-deleted tag history. Get tag IDs with quills_list_tags.",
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

  registerTool(
    "quills_list_feedback_signals",
    {
      ...readOnly,
      description:
        "List the feature requests and bug reports that the Quills autopilot found in closed conversations and resolved tickets, newest first. Pending signals wait for a teammate decision.",
      inputSchema: z.object({
        workspaceId,
        status: z.enum(["pending", "accepted", "dismissed"]).optional(),
        source: z.enum(["conversation", "ticket"]).optional(),
        ...page,
      }),
    },
    async ({ workspaceId: ws, ...filters }) =>
      run(() =>
        client.json(quillsPath(ws, `/feedback-signals${query(filters)}`)),
      ),
  );

  registerTool(
    "get_task_customer_context",
    {
      ...readOnly,
      description:
        "Get customer demand context for a task: linked feedback posts, unique requesters (no emails), companies, and vote totals. Enforces both task project visibility and Quills permissions; MRR is omitted without quills:view_revenue.",
      inputSchema: z.object({
        workspaceId,
        taskId: id("Task"),
      }),
    },
    async ({ workspaceId: ws, taskId }) =>
      run(() =>
        client.json(
          quillsPath(
            ws,
            `/tasks/${encodeURIComponent(taskId)}/customer-context`,
          ),
        ),
      ),
  );

  registerTool(
    "quills_find_similar_feedback",
    {
      ...readOnly,
      description:
        "Find similar or duplicate feedback posts using hybrid PostgreSQL FTS and trigram search (works without AI configured).",
      inputSchema: z.object({
        workspaceId,
        q: z.string().trim().min(2).max(200),
        boardId: id("Board").optional(),
        limit: z.number().int().min(1).max(20).optional(),
      }),
    },
    async ({ workspaceId: ws, q, boardId, limit }) =>
      run(() =>
        client.json(
          quillsPath(ws, `/posts/similar${query({ q, boardId, limit })}`),
        ),
      ),
  );
}
