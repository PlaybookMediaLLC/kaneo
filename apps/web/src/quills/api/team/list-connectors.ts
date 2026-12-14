import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["connectors"].$get;
export type ListConnectorsRequest = InferRequestType<typeof endpoint>;
export type ListConnectorsResponse = InferResponseType<typeof endpoint, 200>;
export const listConnectorsKey = (
  input: ListConnectorsRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listConnectors", input);
export async function listConnectors(
  input: ListConnectorsRequest,
): Promise<ListConnectorsResponse> {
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
export const listConnectorsQuery = (
  input: ListConnectorsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListConnectorsResponse, PortalProblem>({
    queryKey: listConnectorsKey(input, viewer),
    queryFn: () => listConnectors(input),
  });
