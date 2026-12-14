import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getAssistantBudgetQuery,
  type GetAssistantBudgetRequest,
} from "../../api/team/get-assistant-budget";
export function useGetAssistantBudget(
  input: GetAssistantBudgetRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getAssistantBudgetQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
