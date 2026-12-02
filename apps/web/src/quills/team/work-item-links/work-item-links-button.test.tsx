import { describe, expect, it } from "vite-plus/test";
import { listWorkItemLinksFixture } from "../../api/team/list-work-item-links.fixture";
import { postTeam } from "../../pages/team-post/post.fixture";
import { press } from "../../test/actions";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { TeamRuntimeProvider } from "../runtime";
import { WorkItemLinksButton } from "./work-item-links-button";

describe("WorkItemLinksButton", () => {
  it("loads unified work item links only when opened", async () => {
    const api = mockApi();
    api.reply(listWorkItemLinksFixture.ok({ items: [] }));
    const view = renderComponent(
      <TeamRuntimeProvider value={postTeam}>
        <WorkItemLinksButton
          workspaceId="workspace_test_1"
          nodeType="conversation"
          nodeId="conv_1"
        />
      </TeamRuntimeProvider>,
    );
    expect(api.calls()).toHaveLength(0);
    press("Linked work items");
    expect(await view.findByText("No linked work items yet.")).toBeVisible();
    expect(api.calls("listQuillsWorkItemLinks")).toHaveLength(1);
  });
});
