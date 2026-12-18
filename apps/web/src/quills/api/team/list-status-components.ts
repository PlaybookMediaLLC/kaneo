import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["status"]["components"].$get;
export type ListStatusComponentsRequest = InferRequestType<typeof endpoint>;
export type ListStatusComponentsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listStatusComponentsKey = (
  input: ListStatusComponentsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listStatusComponents",
    input,
  );
export async function listStatusComponents(
  input: ListStatusComponentsRequest,
): Promise<ListStatusComponentsResponse> {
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
export const listStatusComponentsQuery = (
  input: ListStatusComponentsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListStatusComponentsResponse, PortalProblem>({
    queryKey: listStatusComponentsKey(input, viewer),
    queryFn: () => listStatusComponents(input),
  });
