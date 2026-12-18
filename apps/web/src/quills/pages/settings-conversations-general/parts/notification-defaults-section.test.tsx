import { waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { NotificationDefaultsSection } from "./notification-defaults-section";

it("renders default digest setting when notification defaults load", async () => {
  const api = mockApi();
  api.reply({ digestFrequency: "daily", matrix: [] });
  const view = renderComponent(
    teamElement(
      <NotificationDefaultsSection workspaceId="w1" disabled={false} />,
    ),
  );
  expect(
    await view.findByText("Workspace notification defaults"),
  ).toBeInTheDocument();
});

it("stays hidden when notification defaults fail to load", async () => {
  const api = mockApi();
  api.fail();
  const view = renderComponent(
    teamElement(
      <NotificationDefaultsSection workspaceId="w1" disabled={false} />,
    ),
  );
  await waitFor(() => expect(api.calls()).toHaveLength(1));
  expect(view.queryByText("Workspace notification defaults")).toBeNull();
});
