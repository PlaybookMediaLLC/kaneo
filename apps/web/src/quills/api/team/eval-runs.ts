import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const base = client.quills[":workspaceId"].assistant["eval-runs"];
const listEndpoint = base.$get;
const runEndpoint = base.$post;

export type ListEvalRunsRequest = InferRequestType<typeof listEndpoint>;
export type ListEvalRunsResponse = InferResponseType<typeof listEndpoint, 200>;
export type EvalRunItem = ListEvalRunsResponse["items"][number];
export type EvalCaseDetailItem = EvalRunItem["details"][number];
export type RunEvalRequest = InferRequestType<typeof runEndpoint>;
export type RunEvalResponse = InferResponseType<typeof runEndpoint, 200>;

async function runRequest<T>(call: () => Promise<Response>): Promise<T> {
  try {
    const response = await call();
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return (await response.json()) as T;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}

export const listEvalRunsKey = (input: ListEvalRunsRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listEvalRuns", input);

export const listEvalRuns = (input: ListEvalRunsRequest) =>
  runRequest<ListEvalRunsResponse>(() => listEndpoint(input));

export const runEval = (input: RunEvalRequest) =>
  runRequest<RunEvalResponse>(() => runEndpoint(input));

export const listEvalRunsQuery = (input: ListEvalRunsRequest, viewer: Viewer) =>
  queryOptions<ListEvalRunsResponse, PortalProblem>({
    queryKey: listEvalRunsKey(input, viewer),
    queryFn: () => listEvalRuns(input),
  });
