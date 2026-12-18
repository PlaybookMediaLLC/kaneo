import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["articles"][":articleId"][
    "translations"
  ].$put;
export type SaveHelpCenterArticleTranslationRequest = InferRequestType<
  typeof endpoint
>;
export type SaveHelpCenterArticleTranslationResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const saveHelpCenterArticleTranslationKey = (
  input: SaveHelpCenterArticleTranslationRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "saveHelpCenterArticleTranslation",
    input,
  );
export async function saveHelpCenterArticleTranslation(
  input: SaveHelpCenterArticleTranslationRequest,
): Promise<SaveHelpCenterArticleTranslationResponse> {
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
