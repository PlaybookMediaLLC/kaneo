import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["settings"]["setup-state"].$get;
export type GetSetupStateRequest = InferRequestType<typeof endpoint>;
export type GetSetupStateResponse = InferResponseType<typeof endpoint, 200>;
export const getSetupStateKey = (input: GetSetupStateRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getSetupState", input);
export async function getSetupState(
  input: GetSetupStateRequest,
): Promise<GetSetupStateResponse> {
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
export const getSetupStateQuery = (
  input: GetSetupStateRequest,
  viewer: Viewer,
) =>
  queryOptions<GetSetupStateResponse, PortalProblem>({
    queryKey: getSetupStateKey(input, viewer),
    queryFn: () => getSetupState(input),
  });
