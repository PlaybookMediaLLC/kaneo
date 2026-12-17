import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getMyTicketFormQuery,
  type GetMyTicketFormRequest,
} from "../../api/support/get-my-ticket-form";
export function useGetMyTicketForm(
  input: GetMyTicketFormRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getMyTicketFormQuery(input, viewer),
    enabled: Boolean(input.param.workspace),
  });
}
