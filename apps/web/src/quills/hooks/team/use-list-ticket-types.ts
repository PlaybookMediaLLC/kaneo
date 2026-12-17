import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listTicketTypesQuery,
  type ListTicketTypesRequest,
} from "../../api/team/list-ticket-types";
export function useListTicketTypes(
  input: ListTicketTypesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listTicketTypesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
