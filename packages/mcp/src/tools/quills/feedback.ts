import { z } from "zod";
import { run } from "../../utils/mcp-result.js";
import { registerQuillsFeedbackWriteTools } from "./feedback-writes.js";
import {
  id,
  page,
  postPath,
  query,
  quillsPath,
  readOnly,
  workspaceId,
  type QuillsToolContext,
} from "./shared.js";

function registerListBoardsTool({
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
}

function registerListStatusesTool({
  registerTool,
  client,
}: QuillsToolContext): void {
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
}

function registerListTagsTool({
  registerTool,
  client,
}: QuillsToolContext): void {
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
}

function registerListPostsTool({
  registerTool,
  client,
}: QuillsToolContext): void {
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
}

function registerGetPostTool({
  registerTool,
  client,
}: QuillsToolContext): void {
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
}

function registerListFeedbackSignalsTool({
  registerTool,
  client,
}: QuillsToolContext): void {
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
}

function registerGetTaskCustomerContextTool({
  registerTool,
  client,
}: QuillsToolContext): void {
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
}

function registerFindSimilarFeedbackTool({
  registerTool,
  client,
}: QuillsToolContext): void {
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

export function registerQuillsFeedbackTools(context: QuillsToolContext): void {
  registerListBoardsTool(context);
  registerListStatusesTool(context);
  registerListTagsTool(context);
  registerListPostsTool(context);
  registerGetPostTool(context);
  registerQuillsFeedbackWriteTools(context);
  registerListFeedbackSignalsTool(context);
  registerGetTaskCustomerContextTool(context);
  registerFindSimilarFeedbackTool(context);
}
