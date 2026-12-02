import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listMailboxesQuery,
  type ListMailboxesRequest,
} from "../../api/team/list-mailboxes";
export function useListMailboxes(input: ListMailboxesRequest, viewer: Viewer) {
  return useQuery({
    ...listMailboxesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
