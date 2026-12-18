import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getTicketStageLabelsQuery,
  type GetTicketStageLabelsRequest,
} from "../../api/team/get-ticket-stage-labels";
export function useGetTicketStageLabels(
  input: GetTicketStageLabelsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getTicketStageLabelsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
