import { describe, expect, it, vi } from "vite-plus/test";
import { getVoiceSessionFixture } from "../../../api/team/get-voice-session.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { VoiceTranscriptDrawer } from "./voice-transcript-drawer";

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

describe("VoiceTranscriptDrawer", () => {
  it("loads and displays session transcript and handoff reason", async () => {
    mockApi().reply(
      getVoiceSessionFixture.ok({
        id: "sess_1",
        status: "handed_off",
        handoffReason: "Caller requested billing specialist",
        messages: [
          {
            id: "msg_1",
            senderType: "visitor",
            content: "I need help with my invoice.",
            isInternal: false,
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      }),
    );
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <VoiceTranscriptDrawer
          workspaceId="workspace_test_1"
          sessionId="sess_1"
          onClose={vi.fn()}
        />
      </TeamRuntimeProvider>,
    );
    expect(
      await view.findByText(/I need help with my invoice\./),
    ).toBeInTheDocument();
    expect(
      view.getByText(/Caller requested billing specialist/),
    ).toBeInTheDocument();
  });
});
