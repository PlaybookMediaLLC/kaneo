import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["eval-runs"].$get;
export type ListAssistantEvalRunsRequest = InferRequestType<typeof endpoint>;
export type ListAssistantEvalRunsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listAssistantEvalRunsKey = (
  input: ListAssistantEvalRunsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listAssistantEvalRuns",
    input,
  );
export async function listAssistantEvalRuns(
  input: ListAssistantEvalRunsRequest,
): Promise<ListAssistantEvalRunsResponse> {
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
export const listAssistantEvalRunsQuery = (
  input: ListAssistantEvalRunsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListAssistantEvalRunsResponse, PortalProblem>({
    queryKey: listAssistantEvalRunsKey(input, viewer),
    queryFn: () => listAssistantEvalRuns(input),
  });
