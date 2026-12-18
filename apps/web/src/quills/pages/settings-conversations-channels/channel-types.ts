import type { CreateVoiceWebrtcTokenResponse } from "../../api/team/create-voice-webrtc-token";
import type { GetVoiceConfigResponse } from "../../api/team/get-voice-config";
import type { GetVoiceSessionResponse } from "../../api/team/get-voice-session";
import type { ListMessagingChannelsResponse } from "../../api/team/list-messaging-channels";
import type { ListVoiceSessionsResponse } from "../../api/team/list-voice-sessions";
import type { UpdateVoiceConfigRequest } from "../../api/team/update-voice-config";
import type { UpsertMessagingChannelRequest } from "../../api/team/upsert-messaging-channel";

export type MessagingChannelItem =
  ListMessagingChannelsResponse["items"][number];
export type MessagingChannel = MessagingChannelItem["channel"];
export type VoiceProvider = GetVoiceConfigResponse["provider"];
export type VoiceSessionItem = ListVoiceSessionsResponse["items"][number];
export type VoiceCallStatus = VoiceSessionItem["status"];
export type VoiceTranscriptMessage =
  GetVoiceSessionResponse["messages"][number];

export type {
  CreateVoiceWebrtcTokenResponse,
  GetVoiceConfigResponse,
  GetVoiceSessionResponse,
  ListMessagingChannelsResponse,
  ListVoiceSessionsResponse,
  UpdateVoiceConfigRequest,
  UpsertMessagingChannelRequest,
};
