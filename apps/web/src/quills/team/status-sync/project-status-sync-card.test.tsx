import { describe, expect, it } from "vite-plus/test";
import { postTeam } from "../../pages/team-post/post.fixture";
import { renderComponent } from "../../test/render";
import { TeamRuntimeProvider } from "../runtime";
import { ProjectStatusSyncCard } from "./project-status-sync-card";

describe("ProjectStatusSyncCard", () => {
  it("renders status sync card and disables button without manageSettings", () => {
    const view = renderComponent(
      <TeamRuntimeProvider
        value={{
          ...postTeam,
          permissions: { ...postTeam.permissions, manageSettings: false },
        }}
      >
        <ProjectStatusSyncCard workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(
      view.getByRole("button", { name: "Project status sync" }),
    ).toBeDisabled();
  });
});
