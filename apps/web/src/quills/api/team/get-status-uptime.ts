import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["status"]["uptime"].$get;
export type GetStatusUptimeRequest = InferRequestType<typeof endpoint>;
export type GetStatusUptimeResponse = InferResponseType<typeof endpoint, 200>;
export const getStatusUptimeKey = (
  input: GetStatusUptimeRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getStatusUptime", input);
export async function getStatusUptime(
  input: GetStatusUptimeRequest,
): Promise<GetStatusUptimeResponse> {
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
export const getStatusUptimeQuery = (
  input: GetStatusUptimeRequest,
  viewer: Viewer,
) =>
  queryOptions<GetStatusUptimeResponse, PortalProblem>({
    queryKey: getStatusUptimeKey(input, viewer),
    queryFn: () => getStatusUptime(input),
  });
