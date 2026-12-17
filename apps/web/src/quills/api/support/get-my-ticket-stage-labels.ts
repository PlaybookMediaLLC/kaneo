import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills-public"][":workspace"]["support"]["ticket-stage-labels"].$get;
export type GetMyTicketStageLabelsRequest = InferRequestType<typeof endpoint>;
export type GetMyTicketStageLabelsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getMyTicketStageLabelsKey = (
  input: GetMyTicketStageLabelsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspace,
    viewer,
    "support",
    "getMyTicketStageLabels",
    input,
  );
export async function getMyTicketStageLabels(
  input: GetMyTicketStageLabelsRequest,
): Promise<GetMyTicketStageLabelsResponse> {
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
export const getMyTicketStageLabelsQuery = (
  input: GetMyTicketStageLabelsRequest,
  viewer: Viewer,
) =>
  queryOptions<GetMyTicketStageLabelsResponse, PortalProblem>({
    queryKey: getMyTicketStageLabelsKey(input, viewer),
    queryFn: () => getMyTicketStageLabels(input),
  });
