import { DEFAULT_CONFIDENCE_THRESHOLD } from "@quills/ai/customer-agent";
import type { Database } from "../../framework/define-route";
import type { AgentChannelMode } from "../../../database/quills/schema/agent-guardrails";
import {
  settings,
  type StoredAssistantConfig,
} from "../../../database/quills/schema/auth";
import type { Conversation } from "../../support/conversation-model";
import { withinOfficeHours } from "../../support/presence";
import { readSettingsKey } from "../../feedback/settings-json";
import { parseJson } from "../../settings/area";
import { readConfig } from "../settings";
import { resolveEffectiveReleaseForConversation } from "./release-resolver";

type ChannelSettings = {
  mode: AgentChannelMode;
  confidenceThreshold: number;
};

function resolveChannelSettings(
  rawConfig: unknown,
  channelKey: string,
  legacyEnabled: boolean,
  releaseChannelConfigs?: unknown,
): ChannelSettings {
  const releaseChannel = (
    releaseChannelConfigs as
      | Partial<
          Record<string, { mode?: unknown; confidenceThreshold?: unknown }>
        >
      | null
      | undefined
  )?.[channelKey];
  if (
    releaseChannel?.mode === "off" ||
    releaseChannel?.mode === "draft" ||
    releaseChannel?.mode === "auto"
  ) {
    return {
      mode: releaseChannel.mode,
      confidenceThreshold:
        typeof releaseChannel.confidenceThreshold === "number" &&
        Number.isFinite(releaseChannel.confidenceThreshold)
          ? releaseChannel.confidenceThreshold
          : DEFAULT_CONFIDENCE_THRESHOLD,
    };
  }
  const stored = (
    rawConfig as {
      agents?: {
        agent?: {
          channels?: Partial<
            Record<
              string,
              { mode?: AgentChannelMode; confidenceThreshold?: number }
            >
          >;
        };
      };
    } | null
  )?.agents?.agent?.channels?.[channelKey];
  if (stored?.mode) {
    return {
      mode: stored.mode,
      confidenceThreshold:
        typeof stored.confidenceThreshold === "number"
          ? stored.confidenceThreshold
          : DEFAULT_CONFIDENCE_THRESHOLD,
    };
  }
  // Backward compatibility: workspaces without explicit channel mode inherit legacy agent.enabled.
  return {
    mode: legacyEnabled ? "auto" : "off",
    confidenceThreshold: DEFAULT_CONFIDENCE_THRESHOLD,
  };
}

export const widgetChat = (conversation: Conversation) =>
  conversation.source === "widget" && conversation.channel === "messenger";

export function agentMayReply(conversation: Conversation) {
  return (
    conversation.status === "open" &&
    conversation.endReason !== "spam" &&
    conversation.endReason !== "merged" &&
    conversation.visibility === "shared" &&
    !conversation.aiExcluded &&
    !conversation.assignedAgentPrincipalId
  );
}

async function widgetAgentAllowedNow(
  db: Database,
  live: ReturnType<typeof readConfig>,
) {
  if (!live.agent.enabled || !live.agent.channels.includes("widget")) {
    return false;
  }
  if (live.agent.schedule !== "outside_office_hours") return true;
  return !withinOfficeHours(
    await readSettingsKey(db, "metadata", "officeHours"),
    new Date(),
  );
}

/** Admission and delivery use the same live controls, even with a pinned release. */
export async function customerPolicy(db: Database, conversation: Conversation) {
  const [row] = await db
    .select({
      config: settings.assistantConfig,
      revision: settings.assistantConfigRevision,
      featureFlags: settings.featureFlags,
    })
    .from(settings)
    .limit(1);
  if (!row || parseJson(row.featureFlags).ai === false) return null;
  const widget = widgetChat(conversation);
  const live = readConfig(row.config);
  if (widget && !(await widgetAgentAllowedNow(db, live))) return null;
  const release = await resolveEffectiveReleaseForConversation(
    db,
    conversation.workspaceId,
    conversation.id,
  );
  const snapshot = release?.bundle.configSnapshot as
    | { assistantSettings?: StoredAssistantConfig; channelConfigs?: unknown }
    | undefined;
  const effective = snapshot?.assistantSettings ?? row.config;
  const config = readConfig(effective);
  const channelSettings = resolveChannelSettings(
    effective,
    widget ? "widget" : conversation.channel,
    config.agent.enabled && (widget || conversation.source === "portal"),
    snapshot?.channelConfigs,
  );
  if (channelSettings.mode === "off") return null;
  return {
    config,
    channelSettings,
    widget,
    maxTurns: live.agent.maxTurns,
    revision: row.revision,
    releaseId: release?.bundle.id,
  };
}
