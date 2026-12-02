import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listOffboardingMailboxesQuery,
  type ListOffboardingMailboxesRequest,
} from "../../api/team/list-offboarding-mailboxes";
export function useListOffboardingMailboxes(
  input: ListOffboardingMailboxesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listOffboardingMailboxesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
