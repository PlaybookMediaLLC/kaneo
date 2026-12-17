import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["ticket-types"][":ticketTypeId"].$patch;
export type UpdateTicketTypeRequest = InferRequestType<typeof endpoint>;
export type UpdateTicketTypeResponse = InferResponseType<typeof endpoint, 200>;
export const updateTicketTypeKey = (
  input: UpdateTicketTypeRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "updateTicketType", input);
export async function updateTicketType(
  input: UpdateTicketTypeRequest,
): Promise<UpdateTicketTypeResponse> {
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
