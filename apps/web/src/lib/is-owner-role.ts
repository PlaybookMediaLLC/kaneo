/** Comma-split safe check for whether a workspace member role string grants ownership. */
export function isOwnerRole(role: string | null | undefined): boolean {
  return typeof role === "string" && role.split(",").includes("owner");
}

/** Comma-split safe check for whether a member holds a specific workspace role. */
export function hasWorkspaceRole(
  role: string | null | undefined,
  target: string,
): boolean {
  return (
    typeof role === "string" &&
    role
      .split(",")
      .map((part) => part.trim())
      .includes(target)
  );
}
