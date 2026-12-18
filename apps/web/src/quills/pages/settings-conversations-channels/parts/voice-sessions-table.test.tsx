import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { VoiceSessionItem } from "../channel-types";
import { VoiceSessionsTable } from "./voice-sessions-table";

const activeSession: VoiceSessionItem = {
  id: "sess_active",
  conversationId: "conv_1",
  channelAccountId: null,
  provider: "twilio",
  externalCallId: "CA_1",
  direction: "inbound",
  fromNumber: "+14155550101",
  toNumber: "+14155550102",
  status: "in_progress",
  durationSecs: 42,
  recordingUrl: null,
  handoffReason: null,
  startedAt: "2026-01-01T00:00:00.000Z",
  endedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const completedSession: VoiceSessionItem = {
  ...activeSession,
  id: "sess_done",
  status: "completed",
};

describe("VoiceSessionsTable", () => {
  it("opens transcript and triggers handoff only for eligible calls", () => {
    const onSelectSession = vi.fn();
    const onHandoff = vi.fn();
    const view = renderComponent(
      <VoiceSessionsTable
        items={[activeSession, completedSession]}
        handingOffId={null}
        onSelectSession={onSelectSession}
        onHandoff={onHandoff}
      />,
    );
    const transcriptButtons = view.getAllByRole("button", {
      name: /Transcript/i,
    });
    expect(transcriptButtons).toHaveLength(2);
    fireEvent.click(transcriptButtons[0]!);
    expect(onSelectSession).toHaveBeenCalledWith("sess_active");

    const handoffButtons = view.getAllByRole("button", {
      name: /Handoff to human/i,
    });
    expect(handoffButtons).toHaveLength(1);
    fireEvent.click(handoffButtons[0]!);
    expect(onHandoff).toHaveBeenCalledWith("sess_active");
  });
});
