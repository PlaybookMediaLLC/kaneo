import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { withQuillsWorkspace } from "../database/quills/client";
import { apps as quillsApps } from "../database/quills/schema/apps";

const MAX_WORKSPACE_APPS_KEYS = 200;

/** Discover workspace-bound Quills app API key IDs in an isolated RLS transaction. */
export async function discoverWorkspaceAppKeyIds(
  workspaceId: string,
  callerUserId: string,
): Promise<string[]> {
  return withQuillsWorkspace(
    { workspaceId, userId: callerUserId },
    async (quillsDb) => {
      const rows = await quillsDb
        .select({ apiKeyId: quillsApps.apiKeyId })
        .from(quillsApps)
        .where(
          and(
            eq(quillsApps.workspaceId, workspaceId),
            isNotNull(quillsApps.apiKeyId),
          ),
        )
        .limit(MAX_WORKSPACE_APPS_KEYS);
      return rows
        .map((row) => row.apiKeyId)
        .filter((id): id is string => typeof id === "string" && id.length > 0);
    },
    { readOnly: true },
  );
}

/** Idempotently disable active workspace Quills apps whose bound API keys were revoked. */
export async function disableRevokedWorkspaceApps(
  workspaceId: string,
  callerUserId: string,
  deletedAppKeyIds: string[],
): Promise<void> {
  if (deletedAppKeyIds.length === 0) return;
  await withQuillsWorkspace(
    { workspaceId, userId: callerUserId },
    async (quillsDb) => {
      await quillsDb
        .update(quillsApps)
        .set({ status: "disabled", updatedAt: new Date() })
        .where(
          and(
            eq(quillsApps.workspaceId, workspaceId),
            eq(quillsApps.status, "active"),
            inArray(quillsApps.apiKeyId, deletedAppKeyIds),
          ),
        );
    },
  );
}
