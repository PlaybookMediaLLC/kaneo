import { useState } from "react";
import { useTeamRuntime } from "../../team/runtime";
import { useListUsers } from "../../hooks/team/use-list-users";
import { useDebouncedValue } from "../../ui/upstream";
import type { ListUsersResponse } from "../../api/team/list-users";
import { composeRecipient } from "./compose-link";

type Customer = ListUsersResponse["items"][number];
export function useMessageRecipient(initial?: string) {
  const team = useTeamRuntime();
  const [query, setQuery] = useState(initial ?? "");
  const [chosen, setTo] = useState<Customer | null>(null);
  const search = useDebouncedValue(query.trim(), 300);
  const users = useListUsers(
    {
      param: { workspaceId: search && !chosen ? team.workspaceId : "" },
      query: { search, limit: "8" },
    },
    team.viewer,
  );
  const found = users.data?.items ?? [];
  const to =
    chosen ??
    (initial === query &&
    search === query &&
    users.data?.nextOffset === null &&
    users.data.total === found.length
      ? composeRecipient(found, query)
      : null);
  return { to, setTo, query, setQuery, found, search, users };
}
