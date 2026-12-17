import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["ticket-stage-labels"].$get;
export type GetTicketStageLabelsRequest = InferRequestType<typeof endpoint>;
export type GetTicketStageLabelsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getTicketStageLabelsKey = (
  input: GetTicketStageLabelsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getTicketStageLabels",
    input,
  );
export async function getTicketStageLabels(
  input: GetTicketStageLabelsRequest,
): Promise<GetTicketStageLabelsResponse> {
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
export const getTicketStageLabelsQuery = (
  input: GetTicketStageLabelsRequest,
  viewer: Viewer,
) =>
  queryOptions<GetTicketStageLabelsResponse, PortalProblem>({
    queryKey: getTicketStageLabelsKey(input, viewer),
    queryFn: () => getTicketStageLabels(input),
  });
