import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { getMyStatusSubscriptionFixture } from "../../../api/portal/get-my-status-subscription.fixture";
import { subscribeStatusFixture } from "../../../api/portal/subscribe-status.fixture";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { StatusSubscribeDialog } from "./status-subscribe-dialog";

const components = [
  {
    id: "comp_1",
    name: "REST API",
    description: null,
    status: "operational" as const,
    showUptime: true,
  },
];

describe("StatusSubscribeDialog", () => {
  it("subscribes a signed-in user to all status page updates", async () => {
    const api = mockApi();
    api.reply(getMyStatusSubscriptionFixture.ok({ subscribed: false }));
    api.reply(
      subscribeStatusFixture.ok({
        subscribed: true,
        scope: "page",
        changed: true,
      }),
    );
    api.reply(getMyStatusSubscriptionFixture.ok({ subscribed: true }));

    const view = renderComponent(
      <StatusSubscribeDialog
        workspaceId="workspace_test_1"
        viewer={{ kind: "user", id: "user_1" }}
        components={components}
      />,
    );

    fireEvent.click(
      view.getByRole("button", { name: /Subscribe to updates/i }),
    );
    expect(
      await view.findByRole("heading", { name: "Subscribe to status updates" }),
    ).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: "Subscribe" }));
    await waitFor(() =>
      expect(api.calls("subscribeQuillsStatus")).toHaveLength(1),
    );
  });

  it("prompts signed-out visitors to sign in without fetching subscription state", async () => {
    const api = mockApi();
    const view = renderComponent(
      <StatusSubscribeDialog
        workspaceId="workspace_test_1"
        viewer={{ kind: "anonymous" }}
        components={components}
      />,
    );

    fireEvent.click(
      view.getByRole("button", { name: /Subscribe to updates/i }),
    );
    expect(
      await view.findByRole("link", { name: "Sign in to subscribe" }),
    ).toBeInTheDocument();
    expect(api.calls("getQuillsMyStatusSubscription")).toHaveLength(0);
  });
});
