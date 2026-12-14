import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["channels"]["voice"]["sessions"].$get;
export type ListVoiceSessionsRequest = InferRequestType<typeof endpoint>;
export type ListVoiceSessionsResponse = InferResponseType<typeof endpoint, 200>;
export const listVoiceSessionsKey = (
  input: ListVoiceSessionsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listVoiceSessions",
    input,
  );
export async function listVoiceSessions(
  input: ListVoiceSessionsRequest,
): Promise<ListVoiceSessionsResponse> {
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
export const listVoiceSessionsQuery = (
  input: ListVoiceSessionsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListVoiceSessionsResponse, PortalProblem>({
    queryKey: listVoiceSessionsKey(input, viewer),
    queryFn: () => listVoiceSessions(input),
  });
