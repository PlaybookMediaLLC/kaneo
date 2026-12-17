import { it, expect } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderComponent, teamElement } from "../../test/render";
import { ConnectorsPanel } from "./connectors-panel";

it("keeps connectors read-only without a settings grant", async () => {
  const api = mockApi();
  api.reply({ items: [] });
  const view = renderComponent(
    teamElement(
      <ConnectorsPanel workspaceId="w1" />,
      { manageSettings: false },
      "w1",
    ),
  );
  expect(await view.findByText("No MCP connectors")).toBeVisible();
  expect(view.queryByRole("button", { name: "Add connector" })).toBeNull();
  expect(api.calls()).toHaveLength(1);
  expect(new URL(api.calls()[0]!.url).pathname).toContain("/quills/w1/");
});
