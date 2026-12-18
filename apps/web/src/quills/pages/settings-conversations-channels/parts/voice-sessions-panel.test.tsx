import { describe, expect, it } from "vite-plus/test";
import { listVoiceSessionsFixture } from "../../../api/team/list-voice-sessions.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { VoiceSessionsPanel } from "./voice-sessions-panel";

const teamValue = {
  workspaceId: "workspace_test_1",
  viewer: { kind: "user" as const, id: "user_test_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
    viewRevenue: true,
  },
};

describe("VoiceSessionsPanel", () => {
  it("renders empty state when no call sessions exist", async () => {
    mockApi().reply(listVoiceSessionsFixture.ok({ items: [] }));
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <VoiceSessionsPanel workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(
      await view.findByText(/No voice call sessions yet/i),
    ).toBeInTheDocument();
  });

  it("renders fetched call sessions in the table", async () => {
    mockApi().reply(
      listVoiceSessionsFixture.ok({
        items: [
          {
            id: "sess_1",
            conversationId: "conv_1",
            channelAccountId: null,
            provider: "twilio",
            externalCallId: "CA123",
            direction: "inbound",
            fromNumber: "+14155550111",
            toNumber: "+14155550222",
            status: "completed",
            durationSecs: 95,
            recordingUrl: null,
            handoffReason: null,
            startedAt: "2026-01-01T00:00:00.000Z",
            endedAt: "2026-01-01T00:01:35.000Z",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:01:35.000Z",
          },
        ],
      }),
    );
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <VoiceSessionsPanel workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(
      await view.findByText(/\+14155550111 → \+14155550222/),
    ).toBeInTheDocument();
    expect(view.getByText("1:35")).toBeInTheDocument();
  });
});
