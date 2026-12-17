import { mockApi } from "../../../test/mock-api";
import { exportConversationTranscriptFixture } from "../../../api/team/export-conversation-transcript.fixture";
import { toast } from "../../../ui/upstream";
import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { press } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import {
  ConversationMenu,
  type ConversationMenuProps,
} from "./conversation-menu";

const transcriptSource = {
  workspaceId: "workspace_test_1",
  conversationId: "one",
};
function renderMenu(props: Partial<ConversationMenuProps>) {
  const handlers = {
    onSnooze: vi.fn(),
    onUnsnooze: vi.fn(),
    onSpam: vi.fn(),
    onNotSpam: vi.fn(),
    onArchive: vi.fn(),
    onUnarchive: vi.fn(),
    onBlock: vi.fn(),
    onUnblock: vi.fn(),
  };
  const view = renderComponent(
    <ConversationMenu
      status="open"
      spam={false}
      archived={false}
      blocked={false}
      {...handlers}
      {...props}
    />,
  );
  press("More actions");
  return { view, handlers };
}

describe("ConversationMenu", () => {
  it("lets readers export a PDF without enabling write actions", async () => {
    const api = mockApi();
    const filename = "conversation-one.pdf";
    api.reply(
      exportConversationTranscriptFixture.ok({
        filename,
        mimeType: "application/pdf",
        content: btoa("%PDF-1.7"),
      }),
    );
    const create = vi.fn(() => "blob:local");
    const revoke = vi.fn();
    vi.stubGlobal(
      "URL",
      class extends URL {
        static createObjectURL = create;
        static revokeObjectURL = revoke;
      },
    );
    const download = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    try {
      const { view } = renderMenu({ transcriptSource, disabled: true });
      const item = await view.findByRole("menuitem", { name: "Export as PDF" });
      expect(view.getByText("Exports include internal notes")).toBeVisible();
      expect(view.queryByRole("menuitem", { name: "Snooze" })).toBeNull();
      expect(api.calls()).toHaveLength(0);
      fireEvent.click(item);
      await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:local"));
      expect(download.mock.contexts[0]).toMatchObject({ download: filename });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ type: "application/pdf", size: 8 }),
      );
      expect(api.calls("exportQuillsConversationTranscript")[0]?.url).toContain(
        "/conversations/one/transcript?format=pdf",
      );
    } finally {
      download.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("offers Markdown if the server refuses an oversized PDF", async () => {
    const api = mockApi();
    const error = vi.spyOn(toast, "error");
    try {
      api.reply({ message: "Oversized" }, 409);
      const { view } = renderMenu({ transcriptSource });
      fireEvent.click(
        await view.findByRole("menuitem", { name: "Export as PDF" }),
      );
      await waitFor(() =>
        expect(error).toHaveBeenCalledWith(
          expect.stringContaining("Export as Markdown"),
        ),
      );
    } finally {
      error.mockRestore();
    }
  });

  it("snoozes, marks spam and blocks the sender of an open conversation", async () => {
    const { view, handlers } = renderMenu({});
    fireEvent.click(await view.findByRole("menuitem", { name: "Snooze" }));
    expect(handlers.onSnooze).toHaveBeenCalledTimes(1);
    press("More actions");
    fireEvent.click(
      await view.findByRole("menuitem", { name: "Mark as spam" }),
    );
    expect(handlers.onSpam).toHaveBeenCalledTimes(1);
    press("More actions");
    fireEvent.click(
      await view.findByRole("menuitem", { name: "Block sender" }),
    );
    expect(handlers.onBlock).toHaveBeenCalledTimes(1);
  });

  it("restores spam and unblocks a blocked sender", async () => {
    const { view, handlers } = renderMenu({
      status: "closed",
      spam: true,
      blocked: true,
    });
    expect(
      await view.findByRole("menuitem", { name: "Not spam" }),
    ).toBeVisible();
    expect(view.queryByRole("menuitem", { name: "Snooze" })).toBeNull();
    fireEvent.click(view.getByRole("menuitem", { name: "Unblock sender" }));
    expect(handlers.onUnblock).toHaveBeenCalledTimes(1);
  });

  it("archives, and unarchives an archived conversation", async () => {
    const { view, handlers } = renderMenu({});
    fireEvent.click(await view.findByRole("menuitem", { name: "Archive" }));
    expect(handlers.onArchive).toHaveBeenCalledTimes(1);
    view.unmount();
    const archived = renderMenu({ archived: true });
    expect(
      await archived.view.findByRole("menuitem", { name: "Unarchive" }),
    ).toBeVisible();
    expect(
      archived.view.queryByRole("menuitem", { name: "Archive" }),
    ).toBeNull();
    fireEvent.click(archived.view.getByRole("menuitem", { name: "Unarchive" }));
    expect(archived.handlers.onUnarchive).toHaveBeenCalledTimes(1);
  });

  it("unsnoozes a snoozed conversation", async () => {
    const { view, handlers } = renderMenu({ status: "snoozed" });
    fireEvent.click(await view.findByRole("menuitem", { name: "Unsnooze" }));
    expect(handlers.onUnsnooze).toHaveBeenCalledTimes(1);
    press("More actions");
    await view.findByRole("menuitem", { name: "Unsnooze" });
    expect(view.queryByRole("menuitem", { name: "Snooze" })).toBeNull();
  });

  it("offers no blocking for a visitor without a profile", async () => {
    const { view } = renderMenu({ blocked: null });
    await view.findByRole("menuitem", { name: "Mark as spam" });
    expect(view.queryByRole("menuitem", { name: /Block/ })).toBeNull();
  });
});
