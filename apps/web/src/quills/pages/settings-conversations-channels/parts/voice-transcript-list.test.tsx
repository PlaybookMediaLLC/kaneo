import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { VoiceTranscriptList } from "./voice-transcript-list";

describe("VoiceTranscriptList", () => {
  it("shows empty transcript notice when there are no messages", () => {
    const view = renderComponent(<VoiceTranscriptList messages={[]} />);
    expect(
      view.getByText(/No transcript turns recorded for this call yet\./i),
    ).toBeInTheDocument();
  });

  it("renders caller and internal agent messages with sender labels", () => {
    const view = renderComponent(
      <VoiceTranscriptList
        messages={[
          {
            id: "m1",
            senderType: "visitor",
            content: "Hello there",
            isInternal: false,
            createdAt: "2026-01-01T00:00:00.000Z",
          },
          {
            id: "m2",
            senderType: "agent",
            content: "Escalated internally",
            isInternal: true,
            createdAt: "2026-01-01T00:00:10.000Z",
          },
        ]}
      />,
    );
    expect(view.getByText("Caller")).toBeInTheDocument();
    expect(view.getByText("Hello there")).toBeInTheDocument();
    expect(view.getByText("Voice AI / Agent")).toBeInTheDocument();
    expect(view.getByText("Internal")).toBeInTheDocument();
  });
});
