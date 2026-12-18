import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills-public"][":workspace"]["portal"]["products"][":product"].$get;
export type GetPortalProductRequest = InferRequestType<typeof endpoint>;
export type GetPortalProductResponse = InferResponseType<typeof endpoint, 200>;
export const getPortalProductKey = (
  input: GetPortalProductRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspace, viewer, "portal", "getPortalProduct", input);
export async function getPortalProduct(
  input: GetPortalProductRequest,
): Promise<GetPortalProductResponse> {
  try {
    const response = await endpoint(input);
    if (!response.ok) throw await toPortalProblem(response, "record", false);
    return response.json();
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}
export const getPortalProductQuery = (
  input: GetPortalProductRequest,
  viewer: Viewer,
) =>
  queryOptions<GetPortalProductResponse, PortalProblem>({
    queryKey: getPortalProductKey(input, viewer),
    queryFn: () => getPortalProduct(input),
  });
