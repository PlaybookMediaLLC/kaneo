import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["articles"][":articleId"][
    "translations"
  ].$delete;
export type DeleteHelpCenterArticleTranslationRequest = InferRequestType<
  typeof endpoint
>;
export type DeleteHelpCenterArticleTranslationResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteHelpCenterArticleTranslationKey = (
  input: DeleteHelpCenterArticleTranslationRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteHelpCenterArticleTranslation",
    input,
  );
export async function deleteHelpCenterArticleTranslation(
  input: DeleteHelpCenterArticleTranslationRequest,
): Promise<DeleteHelpCenterArticleTranslationResponse> {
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
