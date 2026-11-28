import { describePageContract } from "../../test/contracts";
import { meta } from "./meta";
import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { mockApi } from "../../test/mock-api";
import { getRequestByMagicLinkFixture } from "../../api/support/get-request-by-magic-link.fixture";
import { MagicLinkRequestPage } from "./magic-link-request-page";
it("loads the bearer-scoped request without cookies and sends a reply explicitly", async () => {
  const api = mockApi();
  api.reply(getRequestByMagicLinkFixture.ok({ workspaceName: "Acme" }));
  const view = renderComponent(
    <MagicLinkRequestPage workspaceId="w1" token="link-token" />,
  );
  expect(await view.findByText("Acme")).toBeVisible();
  expect(api.calls()[0].credentials).toBe("omit");
  api.reply({ sent: true });
  api.reply(getRequestByMagicLinkFixture.ok({ workspaceName: "Acme" }));
  fireEvent.change(view.getByRole("textbox"), { target: { value: "Thanks" } });
  fireEvent.click(view.getByRole("button", { name: "Send reply" }));
  await waitFor(() =>
    expect(api.calls("replyQuillsRequestByMagicLink")).toHaveLength(1),
  );
  const request = api.calls("replyQuillsRequestByMagicLink")[0];
  expect(new URL(request.url).pathname).toBe(
    "/api/quills-public/w1/request-link/link-token/reply",
  );
  expect(request.credentials).toBe("omit");
});
it("shows an expired link without a reply form", async () => {
  const api = mockApi();
  api.reply({ message: "Gone" }, 404);
  const view = renderComponent(
    <MagicLinkRequestPage workspaceId="w1" token="expired" />,
  );
  await waitFor(() => expect(view.queryByRole("textbox")).toBeNull());
  expect(
    await view.findByRole("heading", { name: "Link no longer active" }),
  ).toBeVisible();
});

describePageContract(
  meta,
  ({ workspaceId }) => (
    <MagicLinkRequestPage workspaceId={workspaceId} token="link-token" />
  ),
  {
    loading: {
      prepare: () => {
        mockApi().defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        mockApi().reply({ message: "Failed" }, 500);
      },
    },
    ready: {
      prepare: () => {
        mockApi().reply(getRequestByMagicLinkFixture.ok());
      },
    },
    done: {
      prepare: () => {
        mockApi().reply(getRequestByMagicLinkFixture.ok());
      },
    },
  },
);
