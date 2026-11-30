import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills-public"][":workspace"]["request-link"][":token"]["reply"]
    .$post;
export type ReplyRequestByMagicLinkRequest = InferRequestType<typeof endpoint>;
export type ReplyRequestByMagicLinkResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const replyRequestByMagicLinkKey = (
  input: ReplyRequestByMagicLinkRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspace,
    viewer,
    "support",
    "replyRequestByMagicLink",
    input,
  );
export async function replyRequestByMagicLink(
  input: ReplyRequestByMagicLinkRequest,
): Promise<ReplyRequestByMagicLinkResponse> {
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
