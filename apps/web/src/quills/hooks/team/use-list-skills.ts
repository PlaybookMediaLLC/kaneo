import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listSkillsQuery,
  type ListSkillsRequest,
} from "../../api/team/list-skills";
export function useListSkills(input: ListSkillsRequest, viewer: Viewer) {
  return useQuery({
    ...listSkillsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
