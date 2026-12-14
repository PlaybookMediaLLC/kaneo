import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["provider-keys"].$put;
export type SetAssistantProviderKeysRequest = InferRequestType<typeof endpoint>;
export type SetAssistantProviderKeysResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const setAssistantProviderKeysKey = (
  input: SetAssistantProviderKeysRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "setAssistantProviderKeys",
    input,
  );
export async function setAssistantProviderKeys(
  input: SetAssistantProviderKeysRequest,
): Promise<SetAssistantProviderKeysResponse> {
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
