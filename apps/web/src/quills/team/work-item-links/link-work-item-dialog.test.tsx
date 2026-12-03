import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createWorkItemLinkFixture } from "../../api/team/create-work-item-link.fixture";
import { postTeam } from "../../pages/team-post/post.fixture";
import { press } from "../../test/actions";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { TeamRuntimeProvider } from "../runtime";
import { LinkWorkItemDialog } from "./link-work-item-dialog";

describe("LinkWorkItemDialog", () => {
  it("searches tasks and creates a unified work_item_link", async () => {
    const api = mockApi();
    api.reply({
      results: [
        {
          id: "task_42",
          type: "task",
          title: "Fix billing sync",
          projectSlug: "ENG",
          taskNumber: 42,
        },
      ],
    });
    api.reply(createWorkItemLinkFixture.ok());
    const onClose = vi.fn();
    const view = renderComponent(
      <TeamRuntimeProvider value={postTeam}>
        <LinkWorkItemDialog
          workspaceId="workspace_test_1"
          sourceType="ticket"
          sourceId="ticket_1"
          onClose={onClose}
        />
      </TeamRuntimeProvider>,
    );
    fireEvent.change(view.getByLabelText("Search by key or title"), {
      target: { value: "billing" },
    });
    await view.findByRole("button", { name: "Link ENG-42 Fix billing sync" });
    press("Link ENG-42 Fix billing sync");
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(api.calls("createQuillsWorkItemLink")).toHaveLength(1);
  });
});
