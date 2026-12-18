import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["settings"]["products"].$get;
export type ListSupportProductsRequest = InferRequestType<typeof endpoint>;
export type ListSupportProductsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listSupportProductsKey = (
  input: ListSupportProductsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listSupportProducts",
    input,
  );
export async function listSupportProducts(
  input: ListSupportProductsRequest,
): Promise<ListSupportProductsResponse> {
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
export const listSupportProductsQuery = (
  input: ListSupportProductsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListSupportProductsResponse, PortalProblem>({
    queryKey: listSupportProductsKey(input, viewer),
    queryFn: () => listSupportProducts(input),
  });
