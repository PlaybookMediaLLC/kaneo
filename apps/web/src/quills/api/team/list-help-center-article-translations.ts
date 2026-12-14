import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["articles"][":articleId"][
    "translations"
  ].$get;
export type ListHelpCenterArticleTranslationsRequest = InferRequestType<
  typeof endpoint
>;
export type ListHelpCenterArticleTranslationsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listHelpCenterArticleTranslationsKey = (
  input: ListHelpCenterArticleTranslationsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listHelpCenterArticleTranslations",
    input,
  );
export async function listHelpCenterArticleTranslations(
  input: ListHelpCenterArticleTranslationsRequest,
): Promise<ListHelpCenterArticleTranslationsResponse> {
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
export const listHelpCenterArticleTranslationsQuery = (
  input: ListHelpCenterArticleTranslationsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListHelpCenterArticleTranslationsResponse, PortalProblem>({
    queryKey: listHelpCenterArticleTranslationsKey(input, viewer),
    queryFn: () => listHelpCenterArticleTranslations(input),
  });
