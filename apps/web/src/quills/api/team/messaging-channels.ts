import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const messagingBase = client.quills[":workspaceId"].channels.messaging;
const listEndpoint = messagingBase.$get;
const upsertEndpoint = messagingBase[":channel"].$put;
const deleteEndpoint = messagingBase[":channel"].$delete;

export type ListMessagingChannelsRequest = InferRequestType<
  typeof listEndpoint
>;
export type ListMessagingChannelsResponse = InferResponseType<
  typeof listEndpoint,
  200
>;
export type MessagingChannelItem =
  ListMessagingChannelsResponse["items"][number];
export type MessagingChannel = MessagingChannelItem["channel"];

export type UpsertMessagingChannelRequest = InferRequestType<
  typeof upsertEndpoint
>;
export type UpsertMessagingChannelResponse = InferResponseType<
  typeof upsertEndpoint,
  200
>;

export type DeleteMessagingChannelRequest = InferRequestType<
  typeof deleteEndpoint
>;
export type DeleteMessagingChannelResponse = InferResponseType<
  typeof deleteEndpoint,
  200
>;

async function runRequest<T>(call: () => Promise<Response>): Promise<T> {
  try {
    const response = await call();
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return (await response.json()) as T;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error) {
      throw error;
    }
    throw networkPortalProblem();
  }
}

export const listMessagingChannelsKey = (
  input: ListMessagingChannelsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listMessagingChannels",
    input,
  );

export const listMessagingChannels = (input: ListMessagingChannelsRequest) =>
  runRequest<ListMessagingChannelsResponse>(() => listEndpoint(input));

export const upsertMessagingChannel = (input: UpsertMessagingChannelRequest) =>
  runRequest<UpsertMessagingChannelResponse>(() => upsertEndpoint(input));

export const deleteMessagingChannel = (input: DeleteMessagingChannelRequest) =>
  runRequest<DeleteMessagingChannelResponse>(() => deleteEndpoint(input));

export const listMessagingChannelsQuery = (
  input: ListMessagingChannelsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListMessagingChannelsResponse, PortalProblem>({
    queryKey: listMessagingChannelsKey(input, viewer),
    queryFn: () => listMessagingChannels(input),
  });
