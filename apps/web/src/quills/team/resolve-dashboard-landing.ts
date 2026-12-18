import { getMyCapabilities, isUnauthorizedError } from "../ui/upstream";
import {
  projectsHomeHref,
  readProductMemory,
  resolveDashboardLandingHref,
  splitHref,
} from "./product-memory";

/**
 * Resolve an optional Feedback landing destination after `/dashboard` picks a workspace.
 * Avoids any extra network call unless the user's saved active experience is Feedback,
 * and verifies `readQuills` before redirecting so revoked roles fail closed to Projects.
 */
export async function resolveDashboardLanding(
  userId: string | undefined,
  workspaceId: string,
): Promise<ReturnType<typeof splitHref> | null> {
  if (readProductMemory(userId, workspaceId)?.active !== "feedback") {
    return null;
  }
  try {
    const capabilities = await getMyCapabilities(workspaceId);
    const href = resolveDashboardLandingHref(
      userId,
      workspaceId,
      capabilities.readQuills === true,
    );
    if (href === projectsHomeHref(workspaceId)) return null;
    return splitHref(href);
  } catch (error) {
    if (isUnauthorizedError(error)) throw error;
    return null;
  }
}
