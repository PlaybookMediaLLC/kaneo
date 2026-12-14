import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["articles"][":articleId"][
    "restore"
  ].$post;
export type RestoreHelpCenterArticleRequest = InferRequestType<typeof endpoint>;
export type RestoreHelpCenterArticleResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const restoreHelpCenterArticleKey = (
  input: RestoreHelpCenterArticleRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "restoreHelpCenterArticle",
    input,
  );
export async function restoreHelpCenterArticle(
  input: RestoreHelpCenterArticleRequest,
): Promise<RestoreHelpCenterArticleResponse> {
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
