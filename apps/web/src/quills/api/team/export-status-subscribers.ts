import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["status"]["subscribers"]["export"].$get;
export type ExportStatusSubscribersRequest = InferRequestType<typeof endpoint>;
export type ExportStatusSubscribersResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const exportStatusSubscribersKey = (
  input: ExportStatusSubscribersRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "exportStatusSubscribers",
    input,
  );
export async function exportStatusSubscribers(
  input: ExportStatusSubscribersRequest,
): Promise<ExportStatusSubscribersResponse> {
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
export const exportStatusSubscribersQuery = (
  input: ExportStatusSubscribersRequest,
  viewer: Viewer,
) =>
  queryOptions<ExportStatusSubscribersResponse, PortalProblem>({
    queryKey: exportStatusSubscribersKey(input, viewer),
    queryFn: () => exportStatusSubscribers(input),
  });
