import {
  selectActiveReleaseBundle,
  type ReleaseBundleSelection,
} from "@quills/ai/releases";
import { inArray } from "drizzle-orm";
import type { Database } from "../../../database/quills/client";
import {
  assistantReleaseBundles,
  type AssistantReleaseBundle,
} from "../../../database/quills/schema/assistant-releases";

/**
 * Loads the workspace's active `live` and `canary` release bundles and deterministically
 * selects the effective bundle for `(workspaceId, conversationId)`.
 */
export async function resolveEffectiveReleaseForConversation(
  db: Database,
  workspaceId: string,
  conversationId: string,
): Promise<ReleaseBundleSelection<AssistantReleaseBundle> | null> {
  const activeRows = await db
    .select()
    .from(assistantReleaseBundles)
    .where(inArray(assistantReleaseBundles.status, ["live", "canary"]))
    .limit(2);

  const live = activeRows.find((row) => row.status === "live") ?? null;
  const canary = activeRows.find((row) => row.status === "canary") ?? null;

  return selectActiveReleaseBundle({
    live,
    canary,
    workspaceId,
    conversationId,
  });
}
