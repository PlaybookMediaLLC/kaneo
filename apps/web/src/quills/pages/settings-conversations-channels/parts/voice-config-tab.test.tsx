import { describe, expect, it } from "vite-plus/test";
import { getVoiceConfigFixture } from "../../../api/team/get-voice-config.fixture";
import { listVoiceSessionsFixture } from "../../../api/team/list-voice-sessions.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { VoiceConfigTab } from "./voice-config-tab";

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

describe("VoiceConfigTab", () => {
  it("loads voice configuration, WebRTC card, and call sessions", async () => {
    const api = mockApi();
    api.reply(listVoiceSessionsFixture.ok());
    api.reply(getVoiceConfigFixture.ok({ phoneNumber: "+14155550199" }));
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <VoiceConfigTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(await view.findByLabelText(/Inbound phone number/i)).toHaveValue(
      "+14155550199",
    );
    expect(view.getByText(/WebRTC test session/i)).toBeInTheDocument();
    expect(view.getByText(/No voice call sessions yet/i)).toBeInTheDocument();
  });

  it("shows a read-only note when settings management is denied", async () => {
    const api = mockApi();
    api.reply(listVoiceSessionsFixture.ok());
    api.reply(getVoiceConfigFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider
        value={{
          ...teamValue,
          permissions: { ...teamValue.permissions, manageSettings: false },
        }}
      >
        <VoiceConfigTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(
      await view.findByText(/settings management access/i),
    ).toBeInTheDocument();
  });
});
