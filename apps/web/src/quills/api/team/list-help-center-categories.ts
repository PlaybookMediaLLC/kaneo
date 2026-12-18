import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["categories"].$get;
export type ListHelpCenterCategoriesRequest = InferRequestType<typeof endpoint>;
export type ListHelpCenterCategoriesResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listHelpCenterCategoriesKey = (
  input: ListHelpCenterCategoriesRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listHelpCenterCategories",
    input,
  );
export async function listHelpCenterCategories(
  input: ListHelpCenterCategoriesRequest,
): Promise<ListHelpCenterCategoriesResponse> {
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
export const listHelpCenterCategoriesQuery = (
  input: ListHelpCenterCategoriesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListHelpCenterCategoriesResponse, PortalProblem>({
    queryKey: listHelpCenterCategoriesKey(input, viewer),
    queryFn: () => listHelpCenterCategories(input),
  });
