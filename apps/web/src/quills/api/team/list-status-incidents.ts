import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["status"]["incidents"].$get;
export type ListStatusIncidentsRequest = InferRequestType<typeof endpoint>;
export type ListStatusIncidentsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listStatusIncidentsKey = (
  input: ListStatusIncidentsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listStatusIncidents",
    input,
  );
export async function listStatusIncidents(
  input: ListStatusIncidentsRequest,
): Promise<ListStatusIncidentsResponse> {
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
export const listStatusIncidentsQuery = (
  input: ListStatusIncidentsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListStatusIncidentsResponse, PortalProblem>({
    queryKey: listStatusIncidentsKey(input, viewer),
    queryFn: () => listStatusIncidents(input),
  });
