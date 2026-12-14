import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["search-synonyms"].$get;
export type ListHelpCenterSearchSynonymsRequest = InferRequestType<
  typeof endpoint
>;
export type ListHelpCenterSearchSynonymsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listHelpCenterSearchSynonymsKey = (
  input: ListHelpCenterSearchSynonymsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listHelpCenterSearchSynonyms",
    input,
  );
export async function listHelpCenterSearchSynonyms(
  input: ListHelpCenterSearchSynonymsRequest,
): Promise<ListHelpCenterSearchSynonymsResponse> {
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
export const listHelpCenterSearchSynonymsQuery = (
  input: ListHelpCenterSearchSynonymsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListHelpCenterSearchSynonymsResponse, PortalProblem>({
    queryKey: listHelpCenterSearchSynonymsKey(input, viewer),
    queryFn: () => listHelpCenterSearchSynonyms(input),
  });
