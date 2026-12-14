import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createVoiceWebrtcTokenFixture } from "../../../api/team/create-voice-webrtc-token.fixture";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { VoiceWebrtcCard } from "./voice-webrtc-card";

describe("VoiceWebrtcCard", () => {
  it("mints a WebRTC test session and displays room details", async () => {
    mockApi().reply(
      createVoiceWebrtcTokenFixture.ok({
        roomName: "room_qa_smoke",
        iceServers: [{ urls: ["stun:stun.example.com:3478"] }],
      }),
    );
    const view = renderComponent(
      <VoiceWebrtcCard workspaceId="workspace_test_1" />,
    );
    fireEvent.change(view.getByLabelText(/Room label/i), {
      target: { value: "qa-smoke" },
    });
    fireEvent.click(view.getByRole("button", { name: /Create test session/i }));
    expect(await view.findByText("room_qa_smoke")).toBeInTheDocument();
    expect(view.getByText("stun:stun.example.com:3478")).toBeInTheDocument();
  });
});
