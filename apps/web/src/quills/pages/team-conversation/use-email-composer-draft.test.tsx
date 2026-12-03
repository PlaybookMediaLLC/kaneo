import { waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getConversationDraftFixture } from "../../api/team/get-conversation-draft.fixture";
import { saveConversationDraftFixture } from "../../api/team/save-conversation-draft.fixture";
import { postTeam } from "../../pages/team-post/post.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { useEmailComposerDraft } from "./use-email-composer-draft";

function DraftHarness(props: {
  mode: "reply" | "note";
  text: string;
  onHydrateText: (body: string) => void;
}) {
  useEmailComposerDraft({
    workspaceId: "ws_1",
    conversationId: "conv_1",
    mailboxId: "mbx_1",
    defaultTo: ["customer@acme.test"],
    mode: props.mode,
    text: props.text,
    onHydrateText: props.onHydrateText,
  });
  return null;
}

describe("useEmailComposerDraft", () => {
  it("never hydrates or autosaves reply drafts while in note mode", async () => {
    const api = mockApi();
    api.reply(
      getConversationDraftFixture.ok({
        draft: {
          id: "drf_1",
          conversationId: "conv_1",
          mailboxId: null,
          authorPrincipalId: "prn_1",
          to: ["customer@acme.test"],
          cc: ["cc@acme.test"],
          bcc: [],
          body: "Saved customer reply",
          attachmentFileIds: [],
          providerDraftId: "pdrf_1",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      }),
    );
    const onHydrateText = vi.fn();
    renderComponent(
      <TeamRuntimeProvider value={postTeam}>
        <DraftHarness
          mode="note"
          text="Secret internal note"
          onHydrateText={onHydrateText}
        />
      </TeamRuntimeProvider>,
    );
    await waitFor(() =>
      expect(api.calls("getQuillsConversationDraft")).toHaveLength(1),
    );
    expect(onHydrateText).not.toHaveBeenCalled();
    expect(api.calls("saveQuillsConversationDraft")).toHaveLength(0);
  });

  it("hydrates reply draft without triggering a redundant PUT until edited", async () => {
    const api = mockApi();
    api.reply(
      getConversationDraftFixture.ok({
        draft: {
          id: "drf_1",
          conversationId: "conv_1",
          mailboxId: null,
          authorPrincipalId: "prn_1",
          to: ["customer@acme.test"],
          cc: [],
          bcc: [],
          body: "Existing reply",
          attachmentFileIds: [],
          providerDraftId: "pdrf_1",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      }),
    );
    api.reply(saveConversationDraftFixture.ok());
    const onHydrateText = vi.fn();
    const view = renderComponent(
      <TeamRuntimeProvider value={postTeam}>
        <DraftHarness mode="reply" text="" onHydrateText={onHydrateText} />
      </TeamRuntimeProvider>,
    );
    await waitFor(() =>
      expect(onHydrateText).toHaveBeenCalledWith("Existing reply"),
    );
    vi.useFakeTimers();
    try {
      view.rerender(
        <TeamRuntimeProvider value={postTeam}>
          <DraftHarness
            mode="reply"
            text="Existing reply"
            onHydrateText={onHydrateText}
          />
        </TeamRuntimeProvider>,
      );
      await vi.advanceTimersByTimeAsync(1600);
      expect(api.calls("saveQuillsConversationDraft")).toHaveLength(0);

      view.rerender(
        <TeamRuntimeProvider value={postTeam}>
          <DraftHarness
            mode="reply"
            text="Existing reply edited"
            onHydrateText={onHydrateText}
          />
        </TeamRuntimeProvider>,
      );
      await vi.advanceTimersByTimeAsync(1600);
      expect(api.calls("saveQuillsConversationDraft")).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
