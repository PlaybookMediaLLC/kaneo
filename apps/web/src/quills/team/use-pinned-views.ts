import { useListConversationViews } from "../hooks/team/use-list-conversation-views";
import { useTeamRuntime } from "./runtime";
import { useViewPreference } from "./use-view-preference";

export function usePinnedViews(visible: boolean, enabled: boolean) {
  const { workspaceId, viewer, permissions, permissionsLoading } =
    useTeamRuntime();
  const [home, choose] = useViewPreference("inbox-home");
  const [order, save] = useViewPreference("inbox-order");
  const read =
    enabled &&
    permissions.read &&
    !permissionsLoading &&
    (visible || Boolean(home));
  const query = useListConversationViews(
    { param: { workspaceId: read ? workspaceId : "" } },
    viewer,
  );
  const positions = new Map(order?.split(",").map((id, index) => [id, index]));
  const items =
    read && !query.isError
      ? (query.data?.items.filter((v) => v.isPinned) ?? [])
      : [];
  items.sort(
    (a, b) =>
      (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity),
  );
  function move(id: string, to: number) {
    const from = items.findIndex((item) => item.id === id);
    if (from === to || from < 0 || to < 0 || to >= items.length) return;
    const ids = items.map((item) => item.id);
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    save(ids.join(","));
  }
  return {
    items,
    home: items.find((v) => v.id === home)?.id,
    choose,
    move,
    loading: read && query.isLoading,
    failed: read && query.isError,
  };
}
