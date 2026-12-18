import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["macros"][":macroId"]["apply"].$post;
export type ApplyMacroRequest = InferRequestType<typeof endpoint>;
export type ApplyMacroResponse = InferResponseType<typeof endpoint, 200>;
export const applyMacroKey = (input: ApplyMacroRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "applyMacro", input);
export async function applyMacro(
  input: ApplyMacroRequest,
): Promise<ApplyMacroResponse> {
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
