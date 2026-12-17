import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["ticket-types"][":ticketTypeId"]["archive"]
    .$post;
export type ArchiveTicketTypeRequest = InferRequestType<typeof endpoint>;
export type ArchiveTicketTypeResponse = InferResponseType<typeof endpoint, 200>;
export const archiveTicketTypeKey = (
  input: ArchiveTicketTypeRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "archiveTicketType",
    input,
  );
export async function archiveTicketType(
  input: ArchiveTicketTypeRequest,
): Promise<ArchiveTicketTypeResponse> {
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
