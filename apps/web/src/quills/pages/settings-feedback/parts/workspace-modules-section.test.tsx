import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { WorkspaceModulesSection } from "./workspace-modules-section";

it("renders module switches for workspace managers when labs config loads", async () => {
  const api = mockApi();
  api.reply({
    roadmap: true,
    changelog: true,
    helpCenter: true,
    supportInbox: true,
    supportTickets: false,
    statusPage: false,
    surveys: false,
    ai: true,
  });
  const view = renderComponent(
    teamElement(<WorkspaceModulesSection workspaceId="w1" />),
  );
  expect(await view.findByText("Workspace modules")).toBeInTheDocument();
  expect(
    view.getByRole("switch", { name: /AI assistant & copilot/i }),
  ).toBeChecked();
});

it("does not query labs settings for non-managers", () => {
  const api = mockApi();
  const view = renderComponent(
    teamElement(<WorkspaceModulesSection workspaceId="w1" />, {
      manageSettings: false,
    }),
  );
  expect(view.queryByText("Workspace modules")).toBeNull();
  expect(api.calls()).toHaveLength(0);
});
