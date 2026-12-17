import type { useListPrincipals } from "../hooks/team/use-list-principals";
import type { useGetWorkspaceContext } from "../hooks/team/use-get-workspace-context";
import type { TeamRuntimeValue } from "./runtime";

// The roster is alphabetical. Resolve an absent viewer without fetching every page.
export function inboxIdentity(
  team: TeamRuntimeValue,
  roster: ReturnType<typeof useListPrincipals>,
) {
  const people = roster.data?.items ?? [];
  const me = people.find((person) => person.userId === team.viewer.id);
  const lookup =
    !team.permissionsLoading &&
    team.permissions.read &&
    !roster.isError &&
    !me &&
    roster.data?.nextOffset != null;
  return {
    people,
    input: { param: { workspaceId: lookup ? team.workspaceId : "" } },
    resolve(context: ReturnType<typeof useGetWorkspaceContext>) {
      if (!lookup || context.isError) return me?.id;
      const actor = context.data?.actor;
      return actor?.workspaceId === team.workspaceId &&
        actor.userId === team.viewer.id
        ? actor.principalId
        : undefined;
    },
  };
}
