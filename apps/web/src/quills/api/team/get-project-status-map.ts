import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["projects"][":projectId"]["status-map"].$get;
export type GetProjectStatusMapRequest = InferRequestType<typeof endpoint>;
export type GetProjectStatusMapResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getProjectStatusMapKey = (
  input: GetProjectStatusMapRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getProjectStatusMap",
    input,
  );
export async function getProjectStatusMap(
  input: GetProjectStatusMapRequest,
): Promise<GetProjectStatusMapResponse> {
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
export const getProjectStatusMapQuery = (
  input: GetProjectStatusMapRequest,
  viewer: Viewer,
) =>
  queryOptions<GetProjectStatusMapResponse, PortalProblem>({
    queryKey: getProjectStatusMapKey(input, viewer),
    queryFn: () => getProjectStatusMap(input),
  });
