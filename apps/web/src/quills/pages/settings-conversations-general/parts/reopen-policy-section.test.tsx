import { waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { ReopenPolicySection } from "./reopen-policy-section";

it("renders reopen window controls when the policy endpoint responds", async () => {
  const api = mockApi();
  api.reply({ mode: "within_days", windowDays: 14, autoCloseAfterDays: 30 });
  const view = renderComponent(
    teamElement(<ReopenPolicySection workspaceId="w1" disabled={false} />),
  );
  expect(
    await view.findByText("Reopen & auto-close policy"),
  ).toBeInTheDocument();
  expect(
    view.getByRole("spinbutton", { name: "Reopen window (days)" }),
  ).toHaveValue(14);
});

it("stays hidden when the policy endpoint is unavailable", async () => {
  const api = mockApi();
  api.fail();
  const view = renderComponent(
    teamElement(<ReopenPolicySection workspaceId="w1" disabled={false} />),
  );
  await waitFor(() => expect(api.calls()).toHaveLength(1));
  expect(view.queryByText("Reopen & auto-close policy")).toBeNull();
});
