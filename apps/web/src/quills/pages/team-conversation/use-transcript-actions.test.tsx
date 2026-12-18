import { mockApi } from "../../test/mock-api";
import { exportConversationTranscriptFixture } from "../../api/team/export-conversation-transcript.fixture";
import { useCommandPaletteStore } from "../../ui/upstream";
import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { useTranscriptActions } from "./use-transcript-actions";
function Actions() {
  const { actions } = useTranscriptActions({
    workspaceId: "workspace_test_1",
    conversationId: "one",
  });
  return (
    <>
      {actions.map((item) => (
        <span key={item.value}>{item.label}</span>
      ))}
    </>
  );
}
describe("useTranscriptActions", () => {
  it("copies only the current transcript from the palette, drops duplicate and stale actions", async () => {
    const api = mockApi();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal(
      "navigator",
      Object.assign(Object.create(navigator), { clipboard: { writeText } }),
    );
    try {
      api.reply(
        exportConversationTranscriptFixture.ok({
          content: "# Notes",
          truncated: true,
        }),
      );
      const view = renderComponent(<Actions />);
      await view.findByText("Export as Markdown");
      const copy = useCommandPaletteStore
        .getState()
        .transcriptActions?.find(({ value }) => value === "copy-markdown");
      if (!copy) throw new Error("No copy action");
      act(() => {
        copy.onRun();
        copy.onRun();
      });
      await waitFor(() => expect(writeText).toHaveBeenCalledWith("# Notes"));
      view.unmount();
      expect(
        useCommandPaletteStore.getState().transcriptActions,
      ).toBeUndefined();
      act(() => copy.onRun());
      expect(api.calls()).toHaveLength(1);
      expect(api.calls()[0]?.url).toContain("format=markdown");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
