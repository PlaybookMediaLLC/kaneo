import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["categories"][":categoryId"]
    .$get;
export type GetHelpCenterCategoryRequest = InferRequestType<typeof endpoint>;
export type GetHelpCenterCategoryResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getHelpCenterCategoryKey = (
  input: GetHelpCenterCategoryRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getHelpCenterCategory",
    input,
  );
export async function getHelpCenterCategory(
  input: GetHelpCenterCategoryRequest,
): Promise<GetHelpCenterCategoryResponse> {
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
export const getHelpCenterCategoryQuery = (
  input: GetHelpCenterCategoryRequest,
  viewer: Viewer,
) =>
  queryOptions<GetHelpCenterCategoryResponse, PortalProblem>({
    queryKey: getHelpCenterCategoryKey(input, viewer),
    queryFn: () => getHelpCenterCategory(input),
  });
