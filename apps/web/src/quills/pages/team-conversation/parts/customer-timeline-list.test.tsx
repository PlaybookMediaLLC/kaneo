import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { CustomerTimelineList } from "./customer-timeline-list";

it("renders cross-channel timeline events for a customer", async () => {
  const api = mockApi();
  api.reply({
    items: [
      {
        kind: "ticket",
        id: "t1",
        title: "Billing export question",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  });
  const view = renderComponent(
    teamElement(<CustomerTimelineList workspaceId="w1" principalId="p1" />),
  );
  expect(await view.findByText("Cross-channel timeline")).toBeInTheDocument();
  expect(view.getByText("Billing export question")).toBeInTheDocument();
});
