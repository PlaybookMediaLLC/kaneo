import { waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getProjectStatusMapFixture } from "../../api/team/get-project-status-map.fixture";
import { listStatusesFixture } from "../../api/team/list-statuses.fixture";
import { listTicketStatusesFixture } from "../../api/team/list-ticket-statuses.fixture";
import { putProjectStatusMapFixture } from "../../api/team/put-project-status-map.fixture";
import { postTeam } from "../../pages/team-post/post.fixture";
import { press } from "../../test/actions";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { TeamRuntimeProvider } from "../runtime";
import { ProjectStatusMapDialog } from "./project-status-map-dialog";

describe("ProjectStatusMapDialog", () => {
  it("loads project columns & mappings and saves updates via PUT", async () => {
    const api = mockApi();
    api.reply([{ id: "proj_1", name: "Core", archivedAt: null }]);
    api.reply(
      listStatusesFixture.ok({
        statuses: [
          {
            id: "ps_1",
            name: "Complete",
            slug: "complete",
            color: "#10b981",
            category: "complete",
            position: 1,
            showOnRoadmap: true,
            isDefault: false,
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      }),
    );
    api.reply(
      listTicketStatusesFixture.ok({
        items: [
          {
            id: "ts_1",
            name: "Closed",
            slug: "closed",
            color: "#10b981",
            category: "closed",
            position: 1,
            isDefault: false,
            publicStage: "resolved",
          },
        ],
      }),
    );
    api.reply([{ id: "col_done", name: "Done", isFinal: true }]);
    api.reply(
      getProjectStatusMapFixture.ok({
        projectId: "proj_1",
        mappings: [
          {
            columnId: "col_done",
            columnName: "Done",
            columnSlug: "done",
            isFinal: true,
            postStatusId: "ps_1",
            ticketStatusId: "ts_1",
            syncDirection: "both",
            multiTaskPolicy: "all_final",
            reopenOnRegress: true,
            isDefault: false,
          },
        ],
      }),
    );
    api.reply(putProjectStatusMapFixture.ok());
    api.reply(
      getProjectStatusMapFixture.ok({ projectId: "proj_1", mappings: [] }),
    );

    const view = renderComponent(
      <TeamRuntimeProvider value={postTeam}>
        <ProjectStatusMapDialog
          workspaceId="workspace_test_1"
          onClose={vi.fn()}
        />
      </TeamRuntimeProvider>,
    );

    expect(await view.findByRole("rowheader", { name: "Done" })).toBeVisible();
    expect(view.getByText("Core")).toBeVisible();
    expect(view.getByText("Complete")).toBeVisible();
    expect(view.getByText("Closed")).toBeVisible();
    press("Save status map");
    await waitFor(() =>
      expect(api.calls("putQuillsProjectStatusMap")).toHaveLength(1),
    );
    expect(await view.findByRole("status")).toHaveTextContent(
      "Status map saved.",
    );
  });
});
