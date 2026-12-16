import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, testTeam } from "../../../test/render";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { fetchAssistantInboxCountsFixture } from "../../../api/team/fetch-assistant-inbox-counts.fixture";
import { AssistantCount } from "./assistant-count";

it("loads all three AI filter counts with one workspace query", async () => {
  const api = mockApi();
  api.reply(
    fetchAssistantInboxCountsFixture.ok({
      pending: 6,
      escalated: 9,
      resolved: 0,
    }),
  );
  const view = renderComponent(
    <TeamRuntimeProvider value={testTeam}>
      {["ai-pending", "ai-escalated", "ai-resolved"].map((filter) => (
        <AssistantCount
          key={filter}
          workspaceId={testTeam.workspaceId}
          filter={filter}
        />
      ))}
    </TeamRuntimeProvider>,
  );
  expect(await view.findByText("6")).toBeInTheDocument();
  expect(view.getByText("9")).toBeInTheDocument();
  expect(view.getByText("0")).toBeInTheDocument();
  expect(api.calls("fetchQuillsAssistantInboxCounts")).toHaveLength(1);
});
