import { withQuillsSystemWorkspace } from "../../database/quills/client";
import { recordSyncHop } from "../../quills/links/sync-ledger";

/**
 * Records an outbound external-tracker sync write (GitHub/Gitea/GitLab) into `quills.sync_ledger`
 * using the canonical `providerRef` (`"${providerType}:${externalId}"`) so inbound webhooks
 * echoing our own write are suppressed and logged as `dropped_echo` (#297).
 */
function normalizeVersion(version: string): string {
  const ms = Date.parse(version);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : version;
}

export async function recordExternalOutboundSync(input: {
  workspaceId: string;
  providerType: "github" | "gitea" | "gitlab";
  externalId: string;
  entityVersion: string;
  origin: string;
  taskId?: string;
  toStatus?: string;
}): Promise<boolean> {
  try {
    if (!input.workspaceId) return false;
    const providerRef = `${input.providerType}:${input.externalId}`;
    const entityVersion = normalizeVersion(input.entityVersion);
    return await withQuillsSystemWorkspace(input.workspaceId, (qdb) =>
      recordSyncHop(qdb, {
        hopKey: `outbound:${providerRef}:${entityVersion}`,
        eventId: input.taskId
          ? `task:${input.taskId}:${entityVersion}`
          : `${providerRef}:${entityVersion}`,
        entityType: input.providerType === "github" ? "gh_issue" : "external",
        entityId: input.externalId,
        entityVersion,
        origin: input.origin,
        providerRef,
        direction: "outbound",
        status: "applied",
        details: {
          source: input.providerType,
          ...(input.toStatus ? { toStatus: input.toStatus } : {}),
        },
      }),
    );
  } catch {
    // Workspaces without Quills provisioned or tests mocking platform DB cleanly skip ledger write.
    return false;
  }
}
