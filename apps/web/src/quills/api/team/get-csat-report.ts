import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["support"]["reporting"]["csat"].$get;
export type GetCsatReportRequest = InferRequestType<typeof endpoint>;
export type GetCsatReportResponse = InferResponseType<typeof endpoint, 200>;
export const getCsatReportKey = (input: GetCsatReportRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getCsatReport", input);
export async function getCsatReport(
  input: GetCsatReportRequest,
): Promise<GetCsatReportResponse> {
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
export const getCsatReportQuery = (
  input: GetCsatReportRequest,
  viewer: Viewer,
) =>
  queryOptions<GetCsatReportResponse, PortalProblem>({
    queryKey: getCsatReportKey(input, viewer),
    queryFn: () => getCsatReport(input),
  });
