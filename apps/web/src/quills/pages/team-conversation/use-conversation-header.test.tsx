import { waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { expect, it } from "vite-plus/test";

import { getConversationFixture } from "../../api/team/get-conversation.fixture";
import { getUserFixture } from "../../api/team/get-user.fixture";
import { restoreConversationFromSpamFixture } from "../../api/team/restore-conversation-from-spam.fixture";

import { TeamRuntimeProvider } from "../../team/runtime";
import { press } from "../../test/actions";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { ConversationHeader } from "./parts/conversation-header";

const team = {
  workspaceId: "workspace_test_1",
  viewer: { kind: "user" as const, id: "user_test_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
  },
};
const people = [
  {
    id: "principal_test_2",
    userId: "user_test_2",
    name: "Ada Teammate",
    avatarUrl: null,
    role: "member",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];
const conversation = getConversationFixture.ok({
  id: "conversation_test_1",
  subject: "Export fails",
  visitorName: "Grace Customer",
  visitorPrincipalId: "principal_test_9",
});
const moves = { onBack: () => {}, onPrevious: () => {}, onNext: () => {} };
const render = (element: ReactElement) =>
  renderComponent(
    <TeamRuntimeProvider value={team}>{element}</TeamRuntimeProvider>,
  );
const header = (value = conversation) => (
  <ConversationHeader
    workspaceId="workspace_test_1"
    conversation={value}
    people={people}
    myPrincipalId="principal_test_1"
    {...moves}
  />
);

/** Answers each request by its operation, so the order of the requests does not matter. */
function answer(answers: Record<string, { body: unknown; status?: number }>) {
  const api = mockApi();
  for (const _answer of Object.keys(answers))
    api.defer(({ resolve }) => {
      const request = api.calls().at(-1)!;
      const id = Object.keys(answers).find((operation) =>
        api.calls(operation).includes(request),
      );
      const reply = id ? answers[id]! : { body: {}, status: 500 };
      resolve(reply.body, reply.status ?? 200);
    });
  return api;
}
const user = (values = {}) => ({ body: getUserFixture.ok(values) });

it("reopens a spam conversation through the spam restore", async () => {
  const api = answer({
    getQuillsUser: user(),
    restoreQuillsConversationFromSpam: {
      body: restoreConversationFromSpamFixture.ok(),
    },
  });
  render(header({ ...conversation, status: "closed", endReason: "spam" }));
  press("Resolved, reopen");
  await waitFor(() =>
    expect(api.calls("restoreQuillsConversationFromSpam")).toHaveLength(1),
  );
  expect(api.calls("setQuillsConversationStatus")).toHaveLength(0);
});
