import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["status"]["components"].$post;
export type CreateStatusComponentRequest = InferRequestType<typeof endpoint>;
export type CreateStatusComponentResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createStatusComponentKey = (
  input: CreateStatusComponentRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createStatusComponent",
    input,
  );
export async function createStatusComponent(
  input: CreateStatusComponentRequest,
): Promise<CreateStatusComponentResponse> {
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
