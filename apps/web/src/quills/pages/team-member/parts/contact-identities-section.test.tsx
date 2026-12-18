import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { ContactIdentitiesSection } from "./contact-identities-section";

it("renders linked identities and hides edit controls without update permission", async () => {
  const api = mockApi();
  api.reply({
    items: [{ id: "id_1", kind: "email", value: "ada+alt@acme.test" }],
  });
  api.reply({ items: [] });
  const view = renderComponent(
    teamElement(
      <ContactIdentitiesSection workspaceId="w1" principalId="p1" />,
      { update: false },
    ),
  );
  expect(await view.findByText("ada+alt@acme.test")).toBeInTheDocument();
  expect(
    view.queryByRole("button", { name: "Add linked identity" }),
  ).toBeNull();
});
