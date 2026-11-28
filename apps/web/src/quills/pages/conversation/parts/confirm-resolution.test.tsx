import { PortalRuntimeProvider } from "../../../portal/runtime";
import { getPublicPortalConfigFixture } from "../../../api/portal/get-public-portal-config.fixture";
import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { ConfirmResolution } from "./confirm-resolution";

it("confirms only after a click and shows a refused confirmation", async () => {
  const api = mockApi();
  api.reply({ message: "Denied" }, 403);
  const view = renderComponent(
    <PortalRuntimeProvider
      value={{
        config: getPublicPortalConfigFixture.ok(),
        viewer: { kind: "user", id: "u1" },
        access: null,
        accessLoading: false,
        accessProblem: null,
      }}
    >
      <ConfirmResolution workspaceId="w1" conversationId="c1" />
    </PortalRuntimeProvider>,
  );
  expect(api.calls()).toHaveLength(0);
  fireEvent.click(view.getByRole("button", { name: /solved/i }));
  await waitFor(() => expect(api.calls()).toHaveLength(1));
  expect(new URL(api.calls()[0].url).pathname).toBe(
    "/api/quills-public/w1/support/conversations/c1/confirm-resolution",
  );
  expect(await view.findByRole("alert")).toBeVisible();
});
