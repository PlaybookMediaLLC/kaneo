import { expect, it } from "vite-plus/test";
import { renderComponent, teamElement } from "../../test/render";
import { SpamDomainAction } from "./spam-domain-action";

it("does not offer domain blocking to a read-only teammate", () => {
  const view = renderComponent(
    teamElement(<SpamDomainAction domain="bad.test" />, {
      manageSettings: false,
    }),
  );
  expect(view.queryByRole("button")).toBeNull();
});
