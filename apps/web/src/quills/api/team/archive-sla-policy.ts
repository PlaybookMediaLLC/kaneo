import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["sla-policies"][":slaPolicyId"]["archive"]
    .$post;
export type ArchiveSlaPolicyRequest = InferRequestType<typeof endpoint>;
export type ArchiveSlaPolicyResponse = InferResponseType<typeof endpoint, 200>;
export const archiveSlaPolicyKey = (
  input: ArchiveSlaPolicyRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "archiveSlaPolicy", input);
export async function archiveSlaPolicy(
  input: ArchiveSlaPolicyRequest,
): Promise<ArchiveSlaPolicyResponse> {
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
