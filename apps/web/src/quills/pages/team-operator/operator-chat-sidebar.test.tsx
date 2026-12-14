import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { OperatorChatSidebar } from "./operator-chat-sidebar";

describe("OperatorChatSidebar", () => {
  it("triggers starter prompts, new thread, and thread selection", () => {
    const onNewThread = vi.fn();
    const onSelectThread = vi.fn();
    const onPickStarter = vi.fn();

    const view = renderComponent(
      <OperatorChatSidebar
        threads={[
          {
            id: "th_1",
            title: "Billing spike review",
            source: "web",
            externalChannelRef: null,
            createdByPrincipalId: null,
            lastMessageAt: "2026-01-01T00:00:00.000Z",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ]}
        selectedThreadId="th_1"
        sending={false}
        onSelectThread={onSelectThread}
        onNewThread={onNewThread}
        onPickStarter={onPickStarter}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: "New Thread" }));
    expect(onNewThread).toHaveBeenCalledTimes(1);

    fireEvent.click(
      view.getByRole("button", { name: "Check volume & escalation spikes" }),
    );
    expect(onPickStarter).toHaveBeenCalledWith(
      "Check volume & escalation spikes",
    );

    fireEvent.click(
      view.getByRole("button", { name: /Billing spike review/i }),
    );
    expect(onSelectThread).toHaveBeenCalledWith("th_1");
  });
});
