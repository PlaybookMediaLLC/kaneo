import { useRecallScheduledMessage } from "../../../hooks/team/use-recall-scheduled-message";
import { useSendScheduledMessageNow } from "../../../hooks/team/use-send-scheduled-message-now";
import type { ScheduledMessageActionsProps } from "./scheduled-message-actions";
import type { ReactElement } from "react";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { replyConversationFixture } from "../../../api/team/reply-conversation.fixture";
import { ScheduledMessageActions } from "./scheduled-message-actions";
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
function Actions(
  props: Omit<ScheduledMessageActionsProps, "recall" | "sendNow">,
) {
  const recall = useRecallScheduledMessage(team.viewer);
  const sendNow = useSendScheduledMessageNow(team.viewer);
  return (
    <ScheduledMessageActions {...props} recall={recall} sendNow={sendNow} />
  );
}
function render(element: ReactElement) {
  const view = renderComponent(wrap(element));
  const rerender = view.rerender;
  return { ...view, rerender: (next: ReactElement) => rerender(wrap(next)) };
}

it("restores a scheduled draft only after a successful authorized recall", async () => {
  const restore = vi.fn(),
    api = mockApi();
  const message = {
    ...replyConversationFixture.ok().message,
    sendStatus: "scheduled" as const,
    scheduledSendAt: new Date(Date.now() + 3600000).toISOString(),
    authorPrincipalId: "p1",
  };
  const view = render(
    <Actions
      workspaceId="w1"
      message={message}
      myPrincipalId="someone-else"
      onRestoreDraft={restore}
    />,
  );
  expect(view.queryByRole("button", { name: "Undo" })).toBeNull();
  view.rerender(
    <Actions
      workspaceId="w1"
      message={message}
      myPrincipalId="p1"
      onRestoreDraft={restore}
    />,
  );
  let finish!: (body: unknown) => void;
  api.defer(({ resolve }) => {
    finish = resolve;
  });
  fireEvent.click(view.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(api.calls()).toHaveLength(1));
  expect(restore).not.toHaveBeenCalled();
  finish({
    recalled: true,
    changed: true,
    messageId: message.id,
    conversationId: "c1",
    ticketId: null,
    content: "Recovered draft",
    attachmentIds: [],
  });
  await waitFor(() => expect(restore).toHaveBeenCalledWith("Recovered draft"));
});
