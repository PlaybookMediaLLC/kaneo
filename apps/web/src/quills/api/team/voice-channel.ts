import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const voiceBase = client.quills[":workspaceId"].channels.voice;
const getConfigEndpoint = voiceBase.config.$get;
const updateConfigEndpoint = voiceBase.config.$put;
const listSessionsEndpoint = voiceBase.sessions.$get;
const getSessionEndpoint = voiceBase.sessions[":sessionId"].$get;
const handoffSessionEndpoint = voiceBase.sessions[":sessionId"].handoff.$post;
const webrtcTokenEndpoint = voiceBase["webrtc-token"].$post;

export type GetVoiceConfigRequest = InferRequestType<typeof getConfigEndpoint>;
export type GetVoiceConfigResponse = InferResponseType<
  typeof getConfigEndpoint,
  200
>;
export type VoiceProvider = GetVoiceConfigResponse["provider"];

export type UpdateVoiceConfigRequest = InferRequestType<
  typeof updateConfigEndpoint
>;
export type UpdateVoiceConfigResponse = InferResponseType<
  typeof updateConfigEndpoint,
  200
>;

export type ListVoiceSessionsRequest = InferRequestType<
  typeof listSessionsEndpoint
>;
export type ListVoiceSessionsResponse = InferResponseType<
  typeof listSessionsEndpoint,
  200
>;
export type VoiceSessionItem = ListVoiceSessionsResponse["items"][number];
export type VoiceCallStatus = VoiceSessionItem["status"];

export type GetVoiceSessionRequest = InferRequestType<
  typeof getSessionEndpoint
>;
export type GetVoiceSessionResponse = InferResponseType<
  typeof getSessionEndpoint,
  200
>;
export type VoiceTranscriptMessage =
  GetVoiceSessionResponse["messages"][number];

export type HandoffVoiceSessionRequest = InferRequestType<
  typeof handoffSessionEndpoint
>;
export type HandoffVoiceSessionResponse = InferResponseType<
  typeof handoffSessionEndpoint,
  200
>;

export type CreateVoiceWebrtcTokenRequest = InferRequestType<
  typeof webrtcTokenEndpoint
>;
export type CreateVoiceWebrtcTokenResponse = InferResponseType<
  typeof webrtcTokenEndpoint,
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

export const getVoiceConfigKey = (
  input: GetVoiceConfigRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getVoiceConfig", input);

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

export const getVoiceSessionKey = (
  input: GetVoiceSessionRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getVoiceSession", input);

export const getVoiceConfig = (input: GetVoiceConfigRequest) =>
  runRequest<GetVoiceConfigResponse>(() => getConfigEndpoint(input));

export const updateVoiceConfig = (input: UpdateVoiceConfigRequest) =>
  runRequest<UpdateVoiceConfigResponse>(() => updateConfigEndpoint(input));

export const listVoiceSessions = (input: ListVoiceSessionsRequest) =>
  runRequest<ListVoiceSessionsResponse>(() => listSessionsEndpoint(input));

export const getVoiceSession = (input: GetVoiceSessionRequest) =>
  runRequest<GetVoiceSessionResponse>(() => getSessionEndpoint(input));

export const handoffVoiceSession = (input: HandoffVoiceSessionRequest) =>
  runRequest<HandoffVoiceSessionResponse>(() => handoffSessionEndpoint(input));

export const createVoiceWebrtcToken = (input: CreateVoiceWebrtcTokenRequest) =>
  runRequest<CreateVoiceWebrtcTokenResponse>(() => webrtcTokenEndpoint(input));

export const getVoiceConfigQuery = (
  input: GetVoiceConfigRequest,
  viewer: Viewer,
) =>
  queryOptions<GetVoiceConfigResponse, PortalProblem>({
    queryKey: getVoiceConfigKey(input, viewer),
    queryFn: () => getVoiceConfig(input),
  });

export const listVoiceSessionsQuery = (
  input: ListVoiceSessionsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListVoiceSessionsResponse, PortalProblem>({
    queryKey: listVoiceSessionsKey(input, viewer),
    queryFn: () => listVoiceSessions(input),
  });

export const getVoiceSessionQuery = (
  input: GetVoiceSessionRequest,
  viewer: Viewer,
) =>
  queryOptions<GetVoiceSessionResponse, PortalProblem>({
    queryKey: getVoiceSessionKey(input, viewer),
    queryFn: () => getVoiceSession(input),
  });
