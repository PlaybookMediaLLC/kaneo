import { z } from "zod";
import { errorResult, run } from "../../utils/mcp-result.js";
import {
  buildChangelogUpdate,
  buildPublishState,
} from "./changelog-payload.js";
import {
  id,
  page,
  query,
  quillsPath,
  readOnly,
  uniqueIdArray,
  workspaceId,
  type QuillsToolContext,
} from "./shared.js";

const isoDateTime = z.iso.datetime({ offset: true }).max(64);
const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(100)
  .regex(
    /^[A-Za-z0-9._:-]+$/,
    "Expected an ASCII idempotency key (letters, digits, ., _, :, -)",
  )
  .describe("Retry-safe ASCII idempotency key (8–100 characters)");

const clearableIdArray = (what: string, max: number) =>
  z
    .array(id(what))
    .max(max)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      `Each ${what} ID can appear only once`,
    );

// Billable AI generation — intentionally NOT marked readOnlyHint.
function registerDraftChangelogTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_draft_changelog",
    {
      description:
        "Draft a changelog entry (a title and a Markdown body) from shipped Quills posts with AI. It saves and publishes nothing: review the draft first. Fails when the workspace has no AI provider.",
      inputSchema: z.object({
        workspaceId,
        postIds: uniqueIdArray("Post", 25),
      }),
    },
    async ({ workspaceId: ws, postIds }) =>
      run(() =>
        client.json(quillsPath(ws, "/changelog/drafts"), {
          method: "POST",
          body: JSON.stringify({ postIds }),
        }),
      ),
  );
}

function registerListChangelogTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_list_changelog",
    {
      ...readOnly,
      description:
        "List Quills changelog entries in a workspace (drafts, scheduled, and published). Filter by status, categoryIds, or full-text search.",
      inputSchema: z.object({
        workspaceId,
        status: z.enum(["draft", "scheduled", "published", "all"]).optional(),
        sort: z.enum(["newest", "oldest"]).optional(),
        categoryIds: uniqueIdArray("Changelog category", 20).optional(),
        search: z.string().trim().min(1).max(200).optional(),
        cursor: id("Changelog entry").optional(),
        limit: page.limit,
      }),
    },
    async ({
      workspaceId: ws,
      status,
      sort,
      categoryIds,
      search,
      cursor,
      limit,
    }) =>
      run(() =>
        client.json(
          quillsPath(
            ws,
            `/changelog${query({
              status,
              sort,
              categoryIds: categoryIds?.join(","),
              search,
              cursor,
              limit,
            })}`,
          ),
        ),
      ),
  );
}

function registerGetChangelogTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_get_changelog",
    {
      ...readOnly,
      description:
        "Get one Quills changelog entry (drafts included), with its linked posts and categories.",
      inputSchema: z.object({
        workspaceId,
        entryId: id("Changelog entry"),
      }),
    },
    async ({ workspaceId: ws, entryId }) =>
      run(() =>
        client.json(
          quillsPath(ws, `/changelog/${encodeURIComponent(entryId)}`),
        ),
      ),
  );
}

function registerListChangelogCategoriesTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_list_changelog_categories",
    {
      ...readOnly,
      description:
        "List Quills changelog categories of a workspace, with their IDs.",
      inputSchema: z.object({ workspaceId, ...page }),
    },
    async ({ workspaceId: ws, limit, offset }) =>
      run(() =>
        client.json(
          quillsPath(ws, `/changelog/categories${query({ limit, offset })}`),
        ),
      ),
  );
}

function registerCreateChangelogTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_create_changelog",
    {
      description:
        "Create a Quills changelog entry (defaults to draft). When status is 'published', you MUST explicitly pass notify (true or false). Supply idempotencyKey for retry-safe CI publishing.",
      inputSchema: z.object({
        workspaceId,
        title: z.string().trim().min(1).max(200),
        content: z.string().trim().min(1).max(100_000),
        status: z.enum(["draft", "scheduled", "published"]).default("draft"),
        publishAt: isoDateTime.optional(),
        displayDate: isoDateTime.nullable().optional(),
        notify: z.boolean().optional(),
        idempotencyKey: idempotencyKeySchema.optional(),
        linkedPostIds: clearableIdArray("Post", 50).optional(),
        categoryIds: clearableIdArray("Changelog category", 50).optional(),
        segmentIds: clearableIdArray("Segment", 50).optional(),
      }),
    },
    async ({
      workspaceId: ws,
      title,
      content,
      status,
      publishAt,
      displayDate,
      notify,
      idempotencyKey,
      linkedPostIds,
      categoryIds,
      segmentIds,
    }) => {
      const built = buildPublishState(status, publishAt, notify);
      if ("error" in built) return errorResult(built.error);
      return run(() =>
        client.json(quillsPath(ws, "/changelog"), {
          method: "POST",
          ...(idempotencyKey && {
            headers: { "Idempotency-Key": idempotencyKey },
          }),
          body: JSON.stringify({
            title,
            content,
            publishState: built.state,
            ...(displayDate !== undefined && { displayDate }),
            ...(notify !== undefined && { notify }),
            ...(idempotencyKey && { idempotencyKey }),
            ...(linkedPostIds && { linkedPostIds }),
            ...(categoryIds && { categoryIds }),
            ...(segmentIds && { segmentIds }),
          }),
        }),
      );
    },
  );
}

function registerUpdateChangelogTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_update_changelog",
    {
      description:
        "Update a Quills changelog entry. Uses additive addLinkedPostIds/removeLinkedPostIds (never replaces unseen linked posts). When changing status to 'published', you MUST explicitly pass notify (true or false).",
      inputSchema: z.object({
        workspaceId,
        entryId: id("Changelog entry"),
        title: z.string().trim().min(1).max(200).optional(),
        content: z.string().trim().min(1).max(100_000).optional(),
        status: z.enum(["draft", "scheduled", "published"]).optional(),
        publishAt: isoDateTime.optional(),
        displayDate: isoDateTime.nullable().optional(),
        notify: z.boolean().optional(),
        addLinkedPostIds: uniqueIdArray("Post", 50).optional(),
        removeLinkedPostIds: uniqueIdArray("Post", 50).optional(),
        categoryIds: clearableIdArray("Changelog category", 50).optional(),
        segmentIds: clearableIdArray("Segment", 50).optional(),
      }),
    },
    async ({ workspaceId: ws, entryId, ...fields }) => {
      const built = buildChangelogUpdate(fields);
      if ("error" in built) return errorResult(built.error);
      return run(() =>
        client.json(
          quillsPath(ws, `/changelog/${encodeURIComponent(entryId)}`),
          {
            method: "PATCH",
            body: JSON.stringify(built.payload),
          },
        ),
      );
    },
  );
}

export function registerQuillsChangelogTools(context: QuillsToolContext): void {
  registerDraftChangelogTool(context);
  registerListChangelogTool(context);
  registerGetChangelogTool(context);
  registerListChangelogCategoriesTool(context);
  registerCreateChangelogTool(context);
  registerUpdateChangelogTool(context);
}
