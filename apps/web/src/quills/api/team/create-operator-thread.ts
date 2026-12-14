import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["operator"]["threads"].$post;
export type CreateOperatorThreadRequest = InferRequestType<typeof endpoint>;
export type CreateOperatorThreadResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createOperatorThreadKey = (
  input: CreateOperatorThreadRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createOperatorThread",
    input,
  );
export async function createOperatorThread(
  input: CreateOperatorThreadRequest,
): Promise<CreateOperatorThreadResponse> {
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
