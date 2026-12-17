import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderComponent, teamElement } from "../../test/render";
import { addWebSourceFixture } from "../../api/team/add-web-source.fixture";
import { Sources } from "./sources";
it("prevents duplicate refreshes while the server is already fetching", async () => {
  const api = mockApi();
  api.reply({
    items: [addWebSourceFixture.ok({ status: "pending", title: "Rules" })],
  });
  api.reply({ items: [] });
  api.reply({ items: [] });
  const view = renderComponent(teamElement(<Sources />));
  const button = await view.findByRole("button", { name: "Refresh" });
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(api.calls("refreshQuillsWebSource")).toHaveLength(0);
});
