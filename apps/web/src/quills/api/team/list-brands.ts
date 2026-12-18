import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["settings"]["brands"].$get;
export type ListBrandsRequest = InferRequestType<typeof endpoint>;
export type ListBrandsResponse = InferResponseType<typeof endpoint, 200>;
export const listBrandsKey = (input: ListBrandsRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listBrands", input);
export async function listBrands(
  input: ListBrandsRequest,
): Promise<ListBrandsResponse> {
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
export const listBrandsQuery = (input: ListBrandsRequest, viewer: Viewer) =>
  queryOptions<ListBrandsResponse, PortalProblem>({
    queryKey: listBrandsKey(input, viewer),
    queryFn: () => listBrands(input),
  });
