import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["status"]["templates"][":templateId"]
    .$delete;
export type DeleteStatusTemplateRequest = InferRequestType<typeof endpoint>;
export type DeleteStatusTemplateResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteStatusTemplateKey = (
  input: DeleteStatusTemplateRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteStatusTemplate",
    input,
  );
export async function deleteStatusTemplate(
  input: DeleteStatusTemplateRequest,
): Promise<DeleteStatusTemplateResponse> {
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
