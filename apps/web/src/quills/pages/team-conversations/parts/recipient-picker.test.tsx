import { fireEvent } from "@testing-library/react";
import { it, expect } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { listUsersFixture } from "../../../api/team/list-users.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { renderComponent } from "../../../test/render";
import { NewMessage } from "./new-message";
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

const ada = {
  principalId: "principal_test_9",
  userId: "user_test_9",
  name: "Ada Customer",
  email: "ada@example.test",
  contactEmail: null,
  image: null,
  emailVerified: true,
  isLead: false,
  country: null,
  locale: null,
  externalId: null,
  attributes: [],
  companyId: null,
  blockedAt: null,
  joinedAt: "2026-01-01T00:00:00.000Z",
  postCount: 0,
  commentCount: 0,
  voteCount: 0,
};

it("clears the selected linked address before another recipient is chosen", async () => {
  const api = mockApi();
  api.reply(listUsersFixture.ok({ items: [ada], total: 1 }));
  const view = renderComponent(
    <TeamRuntimeProvider value={team}>
      <NewMessage
        workspaceId={team.workspaceId}
        onClose={() => {}}
        onStarted={() => {}}
        initial={{ to: ada.email, subject: "Review", body: "Text" }}
      />
    </TeamRuntimeProvider>,
  );
  fireEvent.click(
    await view.findByRole("button", { name: "Remove Ada Customer" }),
  );
  expect(await view.findByLabelText("To")).toHaveValue("");
  expect(view.getByRole("button", { name: "Send" })).toBeDisabled();
  expect(api.calls("startQuillsAgentConversation")).toHaveLength(0);
});
