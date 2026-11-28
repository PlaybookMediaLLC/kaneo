import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { ReplyGuardrailBanner } from "./reply-guardrail-banner";
it("requires explicit confirmation for an internal mention and can switch to a note", () => {
  const note = vi.fn(),
    confirm = vi.fn();
  const view = renderComponent(
    <ReplyGuardrailBanner
      internalWarning={{
        flagged: true,
        reason: "mention",
        matchedMentions: ["@Ada"],
      }}
      confirmingSend
      replyingTeammates={[]}
      canSwitchToNote
      onSwitchToNote={note}
      onConfirmSendAnyway={confirm}
    />,
  );
  expect(view.getByRole("alert")).toHaveTextContent("@Ada");
  expect(confirm).not.toHaveBeenCalled();
  fireEvent.click(
    view.getByRole("button", { name: "Switch to internal note" }),
  );
  expect(note).toHaveBeenCalledOnce();
  fireEvent.click(
    view.getByRole("button", { name: "Send to customer anyway" }),
  );
  expect(confirm).toHaveBeenCalledOnce();
});
it("hides private-note actions when permission is absent", () => {
  const view = renderComponent(
    <ReplyGuardrailBanner
      internalWarning={null}
      confirmingSend={false}
      replyingTeammates={[
        {
          principalId: "p",
          displayName: "Ada",
          avatarUrl: null,
          state: "replying",
          updatedAt: "2026-01-01T00:00:00Z",
        },
      ]}
      canSwitchToNote={false}
      onSwitchToNote={vi.fn()}
    />,
  );
  expect(view.getByRole("status")).toHaveTextContent("Ada");
  expect(view.queryByRole("button")).toBeNull();
});
