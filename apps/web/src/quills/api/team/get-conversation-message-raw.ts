import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversation-messages"][":messageId"]["raw"]
    .$get;
export type GetConversationMessageRawRequest = InferRequestType<
  typeof endpoint
>;
export type GetConversationMessageRawResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getConversationMessageRawKey = (
  input: GetConversationMessageRawRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getConversationMessageRaw",
    input,
  );
export async function getConversationMessageRaw(
  input: GetConversationMessageRawRequest,
): Promise<GetConversationMessageRawResponse> {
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
export const getConversationMessageRawQuery = (
  input: GetConversationMessageRawRequest,
  viewer: Viewer,
) =>
  queryOptions<GetConversationMessageRawResponse, PortalProblem>({
    queryKey: getConversationMessageRawKey(input, viewer),
    queryFn: () => getConversationMessageRaw(input),
  });
