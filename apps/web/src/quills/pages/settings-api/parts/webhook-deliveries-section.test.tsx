import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { WebhookDeliveriesSection } from "./webhook-deliveries-section";
it("scopes the list to the current workspace and respects disabled controls", async () => {
  const api = mockApi();
  api.reply({ webhooks: [] });
  const view = renderComponent(
    <WebhookDeliveriesSection workspaceId="w1" disabled />,
  );
  expect(
    view.getByRole("button", { name: "Inspect webhook deliveries" }),
  ).toBeDisabled();
  expect(api.calls()).toHaveLength(0);
  view.rerender(<WebhookDeliveriesSection workspaceId="w1" />);
  fireEvent.click(
    view.getByRole("button", { name: "Inspect webhook deliveries" }),
  );
  expect(
    await view.findByText("No webhooks configured for this workspace."),
  ).toBeVisible();
  expect(new URL(api.calls()[0].url).pathname).toBe("/api/quills/w1/webhooks");
});
