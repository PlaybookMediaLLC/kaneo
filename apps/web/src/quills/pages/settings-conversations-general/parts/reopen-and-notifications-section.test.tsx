import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { ReopenAndNotificationsSection } from "./reopen-and-notifications-section";

it("renders both reopen policy and notification default sections", async () => {
  const api = mockApi();
  api.reply({ mode: "within_days", windowDays: 7, autoCloseAfterDays: 14 });
  api.reply({ digestFrequency: "hourly", matrix: [] });
  const view = renderComponent(
    teamElement(
      <ReopenAndNotificationsSection workspaceId="w1" disabled={false} />,
    ),
  );
  expect(
    await view.findByText("Reopen & auto-close policy"),
  ).toBeInTheDocument();
  expect(
    await view.findByText("Workspace notification defaults"),
  ).toBeInTheDocument();
});
