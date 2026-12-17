import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"][
    "transcript"
  ].$get;
export type ExportConversationTranscriptRequest = InferRequestType<
  typeof endpoint
>;
export type ExportConversationTranscriptResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const exportConversationTranscriptKey = (
  input: ExportConversationTranscriptRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "exportConversationTranscript",
    input,
  );
export async function exportConversationTranscript(
  input: ExportConversationTranscriptRequest,
): Promise<ExportConversationTranscriptResponse> {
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
export const exportConversationTranscriptQuery = (
  input: ExportConversationTranscriptRequest,
  viewer: Viewer,
) =>
  queryOptions<ExportConversationTranscriptResponse, PortalProblem>({
    queryKey: exportConversationTranscriptKey(input, viewer),
    queryFn: () => exportConversationTranscript(input),
    gcTime: 0,
  });
