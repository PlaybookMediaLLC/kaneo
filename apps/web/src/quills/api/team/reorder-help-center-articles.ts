import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["categories"][":categoryId"][
    "articles"
  ]["order"].$put;
export type ReorderHelpCenterArticlesRequest = InferRequestType<
  typeof endpoint
>;
export type ReorderHelpCenterArticlesResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const reorderHelpCenterArticlesKey = (
  input: ReorderHelpCenterArticlesRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "reorderHelpCenterArticles",
    input,
  );
export async function reorderHelpCenterArticles(
  input: ReorderHelpCenterArticlesRequest,
): Promise<ReorderHelpCenterArticlesResponse> {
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
