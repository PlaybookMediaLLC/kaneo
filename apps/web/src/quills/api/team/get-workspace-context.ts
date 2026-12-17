import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["context"].$get;
export type GetWorkspaceContextRequest = InferRequestType<typeof endpoint>;
export type GetWorkspaceContextResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getWorkspaceContextKey = (
  input: GetWorkspaceContextRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getWorkspaceContext",
    input,
  );
export async function getWorkspaceContext(
  input: GetWorkspaceContextRequest,
): Promise<GetWorkspaceContextResponse> {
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
export const getWorkspaceContextQuery = (
  input: GetWorkspaceContextRequest,
  viewer: Viewer,
) =>
  queryOptions<GetWorkspaceContextResponse, PortalProblem>({
    queryKey: getWorkspaceContextKey(input, viewer),
    queryFn: () => getWorkspaceContext(input),
  });
