import { useFetchAdminOverview } from "../../hooks/team/use-fetch-admin-overview";
import { useGetSetupState } from "../../hooks/team/use-get-setup-state";
import { useGetTeamCounts } from "../../hooks/team/use-get-team-counts";
import { useListBoards } from "../../hooks/team/use-list-boards";
import { useTeamRuntime } from "../../team/runtime";

export function useOverview(workspaceId: string) {
  const { viewer } = useTeamRuntime();
  const param = { workspaceId };
  const overview = useFetchAdminOverview(
    { param, query: { announceOffset: "0" } },
    viewer,
  );
  const boards = useListBoards(
    { param, query: { counts: "true", offset: "0", limit: "100" } },
    viewer,
  );
  const counts = useGetTeamCounts({ param }, viewer);
  const settings = useGetSetupState({ param }, viewer);
  const data = overview.error ? undefined : overview.data;
  const setup = settings.error ? undefined : settings.data;
  const modules = setup?.modules;
  const totals = counts.error ? undefined : counts.data;
  const ready =
    !overview.isPending &&
    !boards.isPending &&
    !settings.isPending &&
    !counts.isPending;
  const feedback = modules?.feedback !== false;
  const canAnnounce = feedback && modules?.changelog !== false;
  return {
    data,
    setup,
    modules,
    totals,
    overview,
    boards,
    counts,
    settings,
    ready,
    feedback,
    support: modules?.supportInbox === false ? undefined : data?.support,
    canAnnounce,
  };
}
export type Overview = ReturnType<typeof useOverview>;
