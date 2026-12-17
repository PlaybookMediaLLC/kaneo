import { expect, it } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { getSetupStateFixture } from "../../../api/team/get-setup-state.fixture";
import { sample } from "../overview.fixture";
import { Health } from "./health";
it("hides administrative links but keeps incident information", () => {
  const view = renderComponent(
    teamElement(<Health data={sample} setup={getSetupStateFixture.ok()} />, {
      manageSettings: false,
    }),
  );
  expect(view.queryByText("Inbound email")).toBeNull();
  expect(view.queryByText("Sending domain")).toBeNull();
  expect(
    view
      .getAllByRole("link")
      .some((link) => link.getAttribute("href")?.endsWith("/status-page")),
  ).toBe(true);
});
