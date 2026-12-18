import { Link } from "@tanstack/react-router";
import { authClient, MenuItem, useGetWorkspaces } from "../ui/upstream";
import { teamHref } from "./team-href";

export interface WorkspaceMenuItemsProps {
  onNavigate?: () => void;
}

/** The caller's workspaces in the switcher menu. It loads them when the menu opens. */
export function WorkspaceMenuItems({ onNavigate }: WorkspaceMenuItemsProps) {
  const { data: workspaces } = useGetWorkspaces();
  return workspaces?.map((workspace) => (
    <MenuItem
      key={workspace.id}
      render={
        <Link
          to={teamHref(workspace.id)}
          onClick={() => {
            onNavigate?.();
            const setActive = authClient.organization?.setActive;
            if (typeof setActive === "function") {
              void Promise.resolve(
                setActive({ organizationId: workspace.id }),
              ).catch(() => undefined);
            }
          }}
        />
      }
    >
      {workspace.name}
    </MenuItem>
  ));
}
