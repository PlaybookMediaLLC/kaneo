import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills-public"][":workspace"]["request-link"][":token"].$get;
export type GetRequestByMagicLinkRequest = InferRequestType<typeof endpoint>;
export type GetRequestByMagicLinkResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getRequestByMagicLinkKey = (
  input: GetRequestByMagicLinkRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspace,
    viewer,
    "support",
    "getRequestByMagicLink",
    input,
  );
export async function getRequestByMagicLink(
  input: GetRequestByMagicLinkRequest,
): Promise<GetRequestByMagicLinkResponse> {
  try {
    const response = await endpoint(input, { init: { credentials: "omit" } });
    if (!response.ok) throw await toPortalProblem(response, "record", true);
    return response.json();
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}
export const getRequestByMagicLinkQuery = (
  input: GetRequestByMagicLinkRequest,
  viewer: Viewer,
) =>
  queryOptions<GetRequestByMagicLinkResponse, PortalProblem>({
    queryKey: getRequestByMagicLinkKey(input, viewer),
    queryFn: () => getRequestByMagicLink(input),
  });
