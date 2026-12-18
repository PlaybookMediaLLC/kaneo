import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getMyTicketStageLabelsQuery,
  type GetMyTicketStageLabelsRequest,
} from "../../api/support/get-my-ticket-stage-labels";
export function useGetMyTicketStageLabels(
  input: GetMyTicketStageLabelsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getMyTicketStageLabelsQuery(input, viewer),
    enabled: Boolean(input.param.workspace),
  });
}
