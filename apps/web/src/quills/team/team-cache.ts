/**
 * True for a cached quills-web query of another workspace or another user.
 * Framework keys start with ["quills", workspaceId, viewerId].
 */
export function isOtherQuillsScope(
  queryKey: readonly unknown[],
  workspaceId: string,
  userId: string,
) {
  if (queryKey[0] === "quills") {
    return queryKey[1] !== workspaceId || queryKey[2] !== userId;
  }
  if (queryKey[0] === "task" && queryKey[1] === "customer-context") {
    return queryKey[2] !== workspaceId || queryKey[3] !== userId;
  }
  return false;
}
