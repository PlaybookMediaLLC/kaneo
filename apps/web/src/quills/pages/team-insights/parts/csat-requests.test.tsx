import { it, expect } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { fireEvent } from "@testing-library/react";
import { mockApi } from "../../../test/mock-api";
import { waitFor } from "@testing-library/react";
import { getCsatSettingsFixture } from "../../../api/team/get-csat-settings.fixture";
import { CsatRequests } from "./csat-requests";
it("keeps sampling and follow-up choices while disabling requests", async () => {
  const api = mockApi();
  const current = getCsatSettingsFixture.ok({
    samplingRate: 37,
    cooldownDays: 7,
    autoCreateFollowUpOnLow: false,
  });
  const updated = { ...current, enabled: false };
  api.reply(current);
  api.reply(updated);
  api.reply(updated);
  const view = renderComponent(
    teamElement(<CsatRequests workspaceId="workspace_test_1" />),
  );
  const toggle = await view.findByRole("switch", {
    name: /Ask for a rating/i,
  });
  fireEvent.click(toggle);
  await waitFor(() =>
    expect(api.calls("getQuillsCsatSettings")).toHaveLength(2),
  );
  expect(await api.calls("setQuillsCsatSettings")[0]!.json()).toEqual(updated);
  await waitFor(() => expect(toggle).not.toBeChecked());
});
it("never queries a manager-only endpoint for viewers", () => {
  const api = mockApi();
  const view = renderComponent(
    teamElement(<CsatRequests workspaceId="workspace_test_1" />, {
      manageSettings: false,
    }),
  );
  expect(view.queryByRole("switch")).toBeNull();
  expect(api.calls()).toHaveLength(0);
});
