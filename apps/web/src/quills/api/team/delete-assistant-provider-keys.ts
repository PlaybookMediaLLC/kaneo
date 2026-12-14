import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["provider-keys"].$delete;
export type DeleteAssistantProviderKeysRequest = InferRequestType<
  typeof endpoint
>;
export type DeleteAssistantProviderKeysResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteAssistantProviderKeysKey = (
  input: DeleteAssistantProviderKeysRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteAssistantProviderKeys",
    input,
  );
export async function deleteAssistantProviderKeys(
  input: DeleteAssistantProviderKeysRequest,
): Promise<DeleteAssistantProviderKeysResponse> {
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
