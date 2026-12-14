import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["assistant"]["skills"].$get;
export type ListSkillsRequest = InferRequestType<typeof endpoint>;
export type ListSkillsResponse = InferResponseType<typeof endpoint, 200>;
export const listSkillsKey = (input: ListSkillsRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listSkills", input);
export async function listSkills(
  input: ListSkillsRequest,
): Promise<ListSkillsResponse> {
  try {
    const response = await endpoint(input);
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return response.json();
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}
export const listSkillsQuery = (input: ListSkillsRequest, viewer: Viewer) =>
  queryOptions<ListSkillsResponse, PortalProblem>({
    queryKey: listSkillsKey(input, viewer),
    queryFn: () => listSkills(input),
  });
