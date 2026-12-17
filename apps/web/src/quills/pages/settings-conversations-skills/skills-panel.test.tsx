import { it, expect } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderComponent, teamElement } from "../../test/render";
import { SkillsPanel } from "./skills-panel";

it("keeps skills read-only without a settings grant", async () => {
  const api = mockApi();
  api.reply({ items: [] });
  const view = renderComponent(
    teamElement(
      <SkillsPanel workspaceId="w1" />,
      { manageSettings: false },
      "w1",
    ),
  );
  expect(await view.findByText("No skills yet")).toBeVisible();
  expect(view.queryByRole("button", { name: "New skill" })).toBeNull();
  expect(api.calls()).toHaveLength(1);
  expect(new URL(api.calls()[0]!.url).pathname).toContain("/quills/w1/");
});
