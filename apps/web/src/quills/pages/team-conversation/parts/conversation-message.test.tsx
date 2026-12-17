import type { ReactElement } from "react";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { replyConversationFixture } from "../../../api/team/reply-conversation.fixture";
import { ConversationMessage } from "./conversation-message";
const team = {
  workspaceId: "w1",
  viewer: { kind: "user" as const, id: "u1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: false,
  },
};
const wrap = (element: ReactElement) => (
  <TeamRuntimeProvider value={team}>{element}</TeamRuntimeProvider>
);
function render(element: ReactElement) {
  const view = renderComponent(wrap(element));
  const rerender = view.rerender;
  return { ...view, rerender: (next: ReactElement) => rerender(wrap(next)) };
}

it("renders an internal note and requests redaction for its exact message", () => {
  const redact = vi.fn();
  const message = {
    ...replyConversationFixture.ok().message,
    isInternal: true,
    content: "Private context",
  };
  const view = render(
    <ConversationMessage
      workspaceId="w1"
      message={message}
      customerName="Ada"
      onRedact={redact}
    />,
  );
  expect(view.getByText("Internal note")).toBeVisible();
  expect(view.getByText("Private context")).toBeVisible();
  fireEvent.click(view.getByRole("button", { name: /redact/i }));
  expect(redact).toHaveBeenCalledWith(message.id);
});

it("keeps a system handoff visible without offering redaction", () => {
  const view = render(
    <ConversationMessage
      workspaceId="w1"
      message={{
        ...replyConversationFixture.ok().message,
        isInternal: true,
        senderType: "system",
        systemKind: "assistant_handoff",
        content: "Handoff details",
      }}
      customerName="Ada"
      onRedact={vi.fn()}
    />,
  );
  expect(view.getByText("Handoff details")).toBeVisible();
  expect(view.queryByRole("button", { name: /redact/i })).toBeNull();
});
