import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["ticket-statuses"][":statusId"].$delete;
export type DeleteTicketStatusRequest = InferRequestType<typeof endpoint>;
export type DeleteTicketStatusResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteTicketStatusKey = (
  input: DeleteTicketStatusRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteTicketStatus",
    input,
  );
export async function deleteTicketStatus(
  input: DeleteTicketStatusRequest,
): Promise<DeleteTicketStatusResponse> {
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
