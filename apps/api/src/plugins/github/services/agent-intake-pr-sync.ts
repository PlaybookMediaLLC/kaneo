import { and, eq, inArray } from "drizzle-orm";
import {
  QuillsWorkspaceUnavailable,
  withQuillsSystemWorkspace,
} from "../../../database/quills/client";
import {
  githubAgentIntakeRuns,
  type GithubAgentIntakeRun,
} from "../../../database/quills/schema/agent-intake";

function sanitizePrUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2000 || !/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

/**
 * Transitions an active GitHub agent intake run when a linked pull request opens or merges (#12):
 * `awaiting_runner -> pr_opened -> merged`. Never regresses a `merged` or `canceled` run.
 */
export async function syncAgentIntakeFromPullRequest(
  workspaceId: string,
  taskId: string,
  prNumber: number,
  prUrl: string,
  merged: boolean,
): Promise<GithubAgentIntakeRun | null> {
  if (!workspaceId || !taskId) return null;
  if (!Number.isSafeInteger(prNumber) || prNumber <= 0) return null;
  const safeUrl = sanitizePrUrl(prUrl);
  if (!safeUrl) return null;

  try {
    return await withQuillsSystemWorkspace(workspaceId, async (db) => {
      const nextStatus = merged ? "merged" : "pr_opened";
      const [updated] = await db
        .update(githubAgentIntakeRuns)
        .set({
          status: nextStatus,
          githubPrNumber: prNumber,
          githubPrUrl: safeUrl,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(githubAgentIntakeRuns.kaneoTaskId, taskId),
            inArray(githubAgentIntakeRuns.status, [
              "awaiting_runner",
              "pr_opened",
            ]),
          ),
        )
        .returning();
      return updated ?? null;
    });
  } catch (error) {
    if (error instanceof QuillsWorkspaceUnavailable) return null;
    throw error;
  }
}
