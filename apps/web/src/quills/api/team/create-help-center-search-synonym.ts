import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["search-synonyms"].$post;
export type CreateHelpCenterSearchSynonymRequest = InferRequestType<
  typeof endpoint
>;
export type CreateHelpCenterSearchSynonymResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createHelpCenterSearchSynonymKey = (
  input: CreateHelpCenterSearchSynonymRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createHelpCenterSearchSynonym",
    input,
  );
export async function createHelpCenterSearchSynonym(
  input: CreateHelpCenterSearchSynonymRequest,
): Promise<CreateHelpCenterSearchSynonymResponse> {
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
