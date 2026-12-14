import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["analytics"]["search-terms"]
    .$get;
export type ListHelpCenterSearchTermsRequest = InferRequestType<
  typeof endpoint
>;
export type ListHelpCenterSearchTermsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listHelpCenterSearchTermsKey = (
  input: ListHelpCenterSearchTermsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listHelpCenterSearchTerms",
    input,
  );
export async function listHelpCenterSearchTerms(
  input: ListHelpCenterSearchTermsRequest,
): Promise<ListHelpCenterSearchTermsResponse> {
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
export const listHelpCenterSearchTermsQuery = (
  input: ListHelpCenterSearchTermsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListHelpCenterSearchTermsResponse, PortalProblem>({
    queryKey: listHelpCenterSearchTermsKey(input, viewer),
    queryFn: () => listHelpCenterSearchTerms(input),
  });
