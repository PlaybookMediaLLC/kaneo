import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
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
    teamElement(
      <>
        {["ai-pending", "ai-escalated", "ai-resolved"].map((filter) => (
          <AssistantCount
            key={filter}
            workspaceId="workspace_test_1"
            filter={filter}
          />
        ))}
      </>,
    ),
  );
  expect(await view.findByText("6")).toBeInTheDocument();
  expect(view.getByText("9")).toBeInTheDocument();
  expect(view.getByText("0")).toBeInTheDocument();
  expect(api.calls("fetchQuillsAssistantInboxCounts")).toHaveLength(1);
});
