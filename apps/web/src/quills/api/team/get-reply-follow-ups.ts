import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"]["reply-follow-ups"].$get;
export type GetReplyFollowUpsRequest = InferRequestType<typeof endpoint>;
export type GetReplyFollowUpsResponse = InferResponseType<typeof endpoint, 200>;
export const getReplyFollowUpsKey = (
  input: GetReplyFollowUpsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getReplyFollowUps",
    input,
  );
export async function getReplyFollowUps(
  input: GetReplyFollowUpsRequest,
): Promise<GetReplyFollowUpsResponse> {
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
export const getReplyFollowUpsQuery = (
  input: GetReplyFollowUpsRequest,
  viewer: Viewer,
) =>
  queryOptions<GetReplyFollowUpsResponse | null, PortalProblem>({
    queryKey: getReplyFollowUpsKey(input, viewer),
    queryFn: async ({ client, signal }) => {
      try {
        return await getReplyFollowUps(input);
      } catch (error) {
        // A later failed refresh must not revive a previously denied default.
        if (
          !signal.aborted &&
          typeof error === "object" &&
          error !== null &&
          "kind" in error &&
          (error.kind === "noAccess" || error.kind === "authRequired")
        ) {
          client.setQueriesData(
            { queryKey: getReplyFollowUpsKey(input, viewer), exact: true },
            null,
          );
        }
        throw error;
      }
    },
  });
