import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills-public"][":workspace"]["support"]["ticket-form"].$get;
export type GetMyTicketFormRequest = InferRequestType<typeof endpoint>;
export type GetMyTicketFormResponse = InferResponseType<typeof endpoint, 200>;
export const getMyTicketFormKey = (
  input: GetMyTicketFormRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspace, viewer, "support", "getMyTicketForm", input);
export async function getMyTicketForm(
  input: GetMyTicketFormRequest,
): Promise<GetMyTicketFormResponse> {
  try {
    const response = await endpoint(input);
    if (!response.ok) throw await toPortalProblem(response, "record", false);
    return response.json();
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}
export const getMyTicketFormQuery = (
  input: GetMyTicketFormRequest,
  viewer: Viewer,
) =>
  queryOptions<GetMyTicketFormResponse, PortalProblem>({
    queryKey: getMyTicketFormKey(input, viewer),
    queryFn: () => getMyTicketForm(input),
  });
