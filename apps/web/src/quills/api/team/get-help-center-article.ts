import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["articles"][":articleId"]
    .$get;
export type GetHelpCenterArticleRequest = InferRequestType<typeof endpoint>;
export type GetHelpCenterArticleResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getHelpCenterArticleKey = (
  input: GetHelpCenterArticleRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getHelpCenterArticle",
    input,
  );
export async function getHelpCenterArticle(
  input: GetHelpCenterArticleRequest,
): Promise<GetHelpCenterArticleResponse> {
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
export const getHelpCenterArticleQuery = (
  input: GetHelpCenterArticleRequest,
  viewer: Viewer,
) =>
  queryOptions<GetHelpCenterArticleResponse, PortalProblem>({
    queryKey: getHelpCenterArticleKey(input, viewer),
    queryFn: () => getHelpCenterArticle(input),
  });
