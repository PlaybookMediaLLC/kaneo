import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["ticket-types"].$post;
export type CreateTicketTypeRequest = InferRequestType<typeof endpoint>;
export type CreateTicketTypeResponse = InferResponseType<typeof endpoint, 200>;
export const createTicketTypeKey = (
  input: CreateTicketTypeRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "createTicketType", input);
export async function createTicketType(
  input: CreateTicketTypeRequest,
): Promise<CreateTicketTypeResponse> {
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
