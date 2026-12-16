import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, testTeam } from "../../../test/render";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { getConversationAssistantActivityFixture } from "../../../api/team/get-conversation-assistant-activity.fixture";
import { AssistantActivity } from "./assistant-activity";

it("shows the outcome, translated reason, rating and collapsible sources scoped to this conversation", async () => {
  const api = mockApi();
  api.reply(
    getConversationAssistantActivityFixture.ok({
      activity: {
        outcome: "handed_off",
        answering: false,
        handoffReason: "low_confidence",
        rating: 5,
        sources: [
          {
            type: "article",
            id: "kb_1",
            title: "Billing",
            url: "https://help.example.org/billing",
          },
        ],
        answeredAt: "2026-01-01T00:00:00Z",
      },
    }),
  );
  const view = renderComponent(
    <TeamRuntimeProvider value={testTeam}>
      <AssistantActivity
        workspaceId={testTeam.workspaceId}
        conversationId="conversation_1"
      />
    </TeamRuntimeProvider>,
  );
  expect(await view.findByText("Handed off")).toBeInTheDocument();
  expect(view.getByText(/Low confidence/)).toBeInTheDocument();
  expect(view.getByText(/5\/5/)).toBeInTheDocument();
  expect(view.getByRole("link", { name: "Billing" })).toBeInTheDocument();
  const toggle = view.getByRole("button", { name: "AI agent activity" });
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(view.queryByRole("link", { name: "Billing" })).toBeNull();
  expect(api.calls("getQuillsConversationAssistantActivity")[0]!.url).toContain(
    "/workspace_test_1/conversations/conversation_1/",
  );
});
