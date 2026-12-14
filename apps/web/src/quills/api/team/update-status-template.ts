import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["status"]["templates"][":templateId"].$patch;
export type UpdateStatusTemplateRequest = InferRequestType<typeof endpoint>;
export type UpdateStatusTemplateResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const updateStatusTemplateKey = (
  input: UpdateStatusTemplateRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "updateStatusTemplate",
    input,
  );
export async function updateStatusTemplate(
  input: UpdateStatusTemplateRequest,
): Promise<UpdateStatusTemplateResponse> {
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
