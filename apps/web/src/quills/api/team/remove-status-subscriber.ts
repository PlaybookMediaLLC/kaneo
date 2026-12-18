import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["status"]["subscribers"][":principalId"]
    .$delete;
export type RemoveStatusSubscriberRequest = InferRequestType<typeof endpoint>;
export type RemoveStatusSubscriberResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const removeStatusSubscriberKey = (
  input: RemoveStatusSubscriberRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "removeStatusSubscriber",
    input,
  );
export async function removeStatusSubscriber(
  input: RemoveStatusSubscriberRequest,
): Promise<RemoveStatusSubscriberResponse> {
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
