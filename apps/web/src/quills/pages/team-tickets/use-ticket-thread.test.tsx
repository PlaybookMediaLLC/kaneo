import { expect, it } from "vite-plus/test";

import { getTicketFixture } from "../../api/team/get-ticket.fixture";
import { listTicketActivityFixture } from "../../api/team/list-ticket-activity.fixture";
import { listTicketMessagesFixture } from "../../api/team/list-ticket-messages.fixture";

import { fill, press } from "../../test/actions";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { TeamRuntimeProvider, type TeamPermissions } from "../../team/runtime";
import { ShortcutListener } from "../../ui/upstream";
import { TicketThread } from "./parts/ticket-thread";

const all = {
  read: true,
  create: true,
  update: true,
  delete: true,
  manageSettings: true,
};
const message = listTicketMessagesFixture.ok({
  items: [
    {
      id: "message_1",
      ticketId: "ticket_test_1",
      conversationId: null,
      senderType: "visitor",
      isInternal: false,
      sendStatus: "sent",
      scheduledSendAt: null,
      author: { principalId: "principal_grace", displayName: "Grace" },
      content: "The login fails.",
      systemEvent: null,
      createdAt: "2026-11-02T00:00:00.000Z",
    },
  ],
});
const ticket = getTicketFixture.ok({
  id: "ticket_test_1",
  requester: {
    principalId: "principal_grace",
    displayName: "Grace",
    avatarUrl: null,
  },
});

function render(permissions: TeamPermissions = all) {
  const api = mockApi();
  api.reply(message);
  api.reply(listTicketActivityFixture.ok());
  const view = renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "workspace_test_1",
        viewer: { kind: "user", id: "user_test_1" },
        permissions,
      }}
    >
      <ShortcutListener />
      <TicketThread ticket={ticket} />
    </TeamRuntimeProvider>,
  );
  return { api, view };
}

it("keeps the text and says so when the message is not sent", async () => {
  const { api, view } = render();
  await view.findByText("The login fails.");
  api.reply({ message: "Too long" }, 400);
  fill("Reply to Grace…", "We fixed it.");
  press("Send to customer");
  expect(await view.findByRole("alert")).toHaveTextContent(
    "The message was not sent.",
  );
  expect(view.getByRole("textbox")).toHaveValue("We fixed it.");
});
