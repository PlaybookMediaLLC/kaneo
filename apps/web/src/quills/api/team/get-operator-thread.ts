import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["operator"]["threads"][
    ":threadId"
  ].$get;
export type GetOperatorThreadRequest = InferRequestType<typeof endpoint>;
export type GetOperatorThreadResponse = InferResponseType<typeof endpoint, 200>;
export const getOperatorThreadKey = (
  input: GetOperatorThreadRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getOperatorThread",
    input,
  );
export async function getOperatorThread(
  input: GetOperatorThreadRequest,
): Promise<GetOperatorThreadResponse> {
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
export const getOperatorThreadQuery = (
  input: GetOperatorThreadRequest,
  viewer: Viewer,
) =>
  queryOptions<GetOperatorThreadResponse, PortalProblem>({
    queryKey: getOperatorThreadKey(input, viewer),
    queryFn: () => getOperatorThread(input),
  });
