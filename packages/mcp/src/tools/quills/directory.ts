import { z } from "zod";
import { run } from "../../utils/mcp-result.js";
import {
  query,
  quillsPath,
  readOnly,
  workspaceId,
  type QuillsToolContext,
} from "./shared.js";

export function registerQuillsDirectoryTools({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_find_user_by_external_id",
    {
      ...readOnly,
      description:
        "Find a Quills customer by your host app's externalId (the signed sub of the widget). Returns their principal ID for proxy voting or post attribution.",
      inputSchema: z.object({
        workspaceId,
        externalId: z.string().trim().min(1).max(255),
      }),
    },
    async ({ workspaceId: ws, externalId }) =>
      run(() =>
        client.json(
          quillsPath(ws, `/users/by-external-id${query({ externalId })}`),
        ),
      ),
  );
}
