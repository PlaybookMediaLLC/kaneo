import { z } from "zod";
import { errorResult, run } from "../../utils/mcp-result.js";
import {
  clearableIdArray,
  id,
  page,
  query,
  quillsPath,
  readOnly,
  workspaceId,
  type QuillsToolContext,
} from "./shared.js";

const articlePath = (ws: string, articleId: string) =>
  quillsPath(ws, `/help-center/articles/${encodeURIComponent(articleId)}`);

const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Expected a lowercase URL slug (letters, digits, and hyphens)",
  );

const segmentIdsSchema = clearableIdArray("Segment", 50);

function registerListHelpCategoriesTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_list_help_categories",
    {
      ...readOnly,
      description:
        "List help-center categories in an Albus workspace with their IDs, visibility (isPublic), and article counts.",
      inputSchema: z.object({
        workspaceId,
        deleted: z.boolean().optional(),
        ...page,
      }),
    },
    async ({ workspaceId: ws, deleted, limit, offset }) =>
      run(() =>
        client.json(
          quillsPath(
            ws,
            `/help-center/categories${query({ deleted, limit, offset })}`,
          ),
        ),
      ),
  );
}

function registerListHelpArticlesTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_list_help_articles",
    {
      ...readOnly,
      description:
        "List or search help-center articles in an Albus workspace (drafts and published). Items omit the full Markdown body; call quills_get_help_article to read an article's content.",
      inputSchema: z.object({
        workspaceId,
        categoryId: id("Help category").optional(),
        status: z.enum(["draft", "published", "all"]).optional(),
        search: z.string().trim().min(1).max(200).optional(),
        deleted: z.boolean().optional(),
        sort: z.enum(["newest", "oldest"]).optional(),
        cursor: id("Article cursor").optional(),
        limit: page.limit,
      }),
    },
    async ({ workspaceId: ws, ...filters }) =>
      run(() =>
        client.json(quillsPath(ws, `/help-center/articles${query(filters)}`)),
      ),
  );
}

function registerGetHelpArticleTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_get_help_article",
    {
      ...readOnly,
      description:
        "Get one Albus help-center article (draft or published) with its full Markdown body, category, and author.",
      inputSchema: z.object({
        workspaceId,
        articleId: id("Article"),
      }),
    },
    async ({ workspaceId: ws, articleId }) =>
      run(() => client.json(articlePath(ws, articleId))),
  );
}

function registerCreateHelpArticleTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_create_help_article",
    {
      description:
        "Create a draft help-center article in Markdown in an Albus workspace. New articles are always created as unpublished drafts; call quills_update_help_article with published=true to publish after review.",
      inputSchema: z.object({
        workspaceId,
        title: z.string().trim().min(1).max(200),
        content: z.string().trim().min(1).max(100_000),
        categoryId: id("Help category").optional(),
        description: z.string().trim().max(300).nullable().optional(),
        slug: slugSchema.optional(),
        position: z.number().int().min(0).max(1_000_000).nullable().optional(),
        segmentIds: segmentIdsSchema.optional(),
      }),
    },
    async ({
      workspaceId: ws,
      title,
      content,
      categoryId,
      description,
      slug,
      position,
      segmentIds,
    }) =>
      run(() =>
        client.json(quillsPath(ws, "/help-center/articles"), {
          method: "POST",
          body: JSON.stringify({
            title,
            content,
            ...(categoryId !== undefined && { categoryId }),
            ...(description !== undefined && { description }),
            ...(slug !== undefined && { slug }),
            ...(position !== undefined && { position }),
            ...(segmentIds !== undefined && { segmentIds }),
          }),
        }),
      ),
  );
}

function registerUpdateHelpArticleTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_update_help_article",
    {
      description:
        "Update, move, publish, or unpublish an Albus help-center article. Provide at least one field to change. Set published=true to publish a draft now, or published=false to return a published article to draft.",
      inputSchema: z.object({
        workspaceId,
        articleId: id("Article"),
        title: z.string().trim().min(1).max(200).optional(),
        content: z.string().trim().min(1).max(100_000).optional(),
        categoryId: id("Help category").optional(),
        description: z.string().trim().max(300).nullable().optional(),
        slug: slugSchema.optional(),
        position: z.number().int().min(0).max(1_000_000).nullable().optional(),
        segmentIds: segmentIdsSchema.optional(),
        published: z.boolean().optional(),
      }),
    },
    async ({ workspaceId: ws, articleId, ...fields }) => {
      const body = Object.fromEntries(
        Object.entries(fields).filter(([, value]) => value !== undefined),
      );
      if (Object.keys(body).length === 0) {
        return errorResult("Provide at least one field to update");
      }
      return run(() =>
        client.json(articlePath(ws, articleId), {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      );
    },
  );
}

export function registerQuillsHelpCenterTools(
  context: QuillsToolContext,
): void {
  registerListHelpCategoriesTool(context);
  registerListHelpArticlesTool(context);
  registerGetHelpArticleTool(context);
  registerCreateHelpArticleTool(context);
  registerUpdateHelpArticleTool(context);
}
