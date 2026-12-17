import { expect, it } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { getSetupStateFixture } from "../../../api/team/get-setup-state.fixture";
import { CreateMenu } from "./create-menu";
it("omits creation when no permitted entry point exists", () => {
  const view = renderComponent(
    teamElement(<CreateMenu modules={getSetupStateFixture.ok().modules} />, {
      update: false,
      create: false,
      manageSettings: false,
    }),
  );
  expect(view.queryByRole("button", { name: "Create" })).toBeNull();
});
