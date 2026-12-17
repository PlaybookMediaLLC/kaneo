import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["ticket-statuses"].$post;
export type CreateTicketStatusRequest = InferRequestType<typeof endpoint>;
export type CreateTicketStatusResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createTicketStatusKey = (
  input: CreateTicketStatusRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createTicketStatus",
    input,
  );
export async function createTicketStatus(
  input: CreateTicketStatusRequest,
): Promise<CreateTicketStatusResponse> {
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
