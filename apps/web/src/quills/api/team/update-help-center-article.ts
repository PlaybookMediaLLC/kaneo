import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["articles"][":articleId"]
    .$patch;
export type UpdateHelpCenterArticleRequest = InferRequestType<typeof endpoint>;
export type UpdateHelpCenterArticleResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const updateHelpCenterArticleKey = (
  input: UpdateHelpCenterArticleRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "updateHelpCenterArticle",
    input,
  );
export async function updateHelpCenterArticle(
  input: UpdateHelpCenterArticleRequest,
): Promise<UpdateHelpCenterArticleResponse> {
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
