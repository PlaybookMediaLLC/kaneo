import { z } from "zod";
import { run } from "../../utils/mcp-result.js";
import {
  query,
  quillsPath,
  readOnly,
  uniqueIdArray,
  workspaceId,
  type QuillsToolContext,
} from "./shared.js";

export function registerQuillsReleaseTools({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_list_releases",
    {
      ...readOnly,
      description:
        "List verified Quills releases and their draft/approved/shipped status. Filter by status or exact version.",
      inputSchema: z.object({
        workspaceId,
        status: z.enum(["draft", "approved", "shipped"]).optional(),
        version: z.string().trim().min(1).max(120).optional(),
      }),
    },
    async ({ workspaceId: ws, status, version }) =>
      run(() =>
        client.json(quillsPath(ws, `/releases${query({ status, version })}`)),
      ),
  );

  // Creates an approval-pending draft only; sends zero customer notifications.
  // Human approval stays in the UI/REST API (no autonomous quills_approve_release MCP tool).
  registerTool(
    "quills_verify_release",
    {
      description:
        "Record a verified release and draft its approval-pending changelog entry. Sends zero customer notifications until a teammate approves the release in Kaneo.",
      inputSchema: z.object({
        workspaceId,
        version: z.string().trim().min(1).max(120),
        title: z.string().trim().min(1).max(200).optional(),
        content: z.string().trim().min(1).max(50_000).optional(),
        source: z
          .enum(["github_release", "github_tag", "github_deployment", "manual"])
          .optional(),
        externalUrl: z
          .string()
          .url()
          .max(2000)
          .refine(
            (value) => /^https?:\/\//i.test(value),
            "URL must use http or https",
          )
          .nullable()
          .optional(),
        commitSha: z.string().trim().min(1).max(128).nullable().optional(),
        taskIds: uniqueIdArray("Task", 200).optional(),
        postIds: uniqueIdArray("Post", 200).optional(),
        ticketIds: uniqueIdArray("Ticket", 200).optional(),
      }),
    },
    async ({
      workspaceId: ws,
      version,
      title,
      content,
      source,
      externalUrl,
      commitSha,
      taskIds,
      postIds,
      ticketIds,
    }) =>
      run(() =>
        client.json(quillsPath(ws, "/releases/verify"), {
          method: "POST",
          body: JSON.stringify({
            version,
            ...(title !== undefined && { title }),
            ...(content !== undefined && { content }),
            ...(source !== undefined && { source }),
            ...(externalUrl !== undefined && { externalUrl }),
            ...(commitSha !== undefined && { commitSha }),
            ...(taskIds !== undefined && { taskIds }),
            ...(postIds !== undefined && { postIds }),
            ...(ticketIds !== undefined && { ticketIds }),
          }),
        }),
      ),
  );
}
