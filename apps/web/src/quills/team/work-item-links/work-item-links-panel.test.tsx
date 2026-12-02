import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { deleteWorkItemLinkFixture } from "../../api/team/delete-work-item-link.fixture";
import { listWorkItemLinksFixture } from "../../api/team/list-work-item-links.fixture";
import { postTeam } from "../../pages/team-post/post.fixture";
import { press } from "../../test/actions";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { TeamRuntimeProvider } from "../runtime";
import { WorkItemLinksPanel } from "./work-item-links-panel";

describe("WorkItemLinksPanel", () => {
  it("lists unified links and unlinks an item", async () => {
    const api = mockApi();
    api.reply(
      listWorkItemLinksFixture.ok({
        items: [
          {
            id: "wil_01test00000000000000000001",
            sourceType: "ticket",
            sourceId: "ticket_1",
            targetType: "task",
            targetId: "task_9",
            relation: "implements",
            externalState: "open",
            externalStateName: "To Do",
            targetIsFinal: false,
            targetColumnId: "col_1",
            syncMode: "both",
            lastSyncedRevision: "0",
            lastSyncedVersion: null,
            syncedAt: null,
            createdBy: null,
            actorType: "user",
            metadata: { externalDisplayId: "KAN-9" },
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      }),
    );
    api.reply(deleteWorkItemLinkFixture.ok());
    api.reply(listWorkItemLinksFixture.ok({ items: [] }));

    const view = renderComponent(
      <TeamRuntimeProvider value={postTeam}>
        <WorkItemLinksPanel
          workspaceId="workspace_test_1"
          nodeType="ticket"
          nodeId="ticket_1"
        />
      </TeamRuntimeProvider>,
    );

    expect(await view.findByText("KAN-9")).toBeVisible();
    press("Unlink KAN-9");
    await waitFor(() =>
      expect(view.getByText("No linked work items yet.")).toBeVisible(),
    );
    expect(api.calls("deleteQuillsWorkItemLink")).toHaveLength(1);
  });
});
