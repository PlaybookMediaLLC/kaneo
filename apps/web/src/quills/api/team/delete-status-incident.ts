import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["status"]["incidents"][":incidentId"]
    .$delete;
export type DeleteStatusIncidentRequest = InferRequestType<typeof endpoint>;
export type DeleteStatusIncidentResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteStatusIncidentKey = (
  input: DeleteStatusIncidentRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteStatusIncident",
    input,
  );
export async function deleteStatusIncident(
  input: DeleteStatusIncidentRequest,
): Promise<DeleteStatusIncidentResponse> {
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
