import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["macros"].$post;
export type CreateMacroRequest = InferRequestType<typeof endpoint>;
export type CreateMacroResponse = InferResponseType<typeof endpoint, 200>;
export const createMacroKey = (input: CreateMacroRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "createMacro", input);
export async function createMacro(
  input: CreateMacroRequest,
): Promise<CreateMacroResponse> {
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
