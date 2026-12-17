import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderComponent, teamElement } from "../../test/render";
import { createSnippetFixture } from "../../api/team/create-snippet.fixture";
import { Sources } from "./sources";
it("retains a source when removal is cancelled", async () => {
  const api = mockApi();
  api.reply({ items: [] });
  api.reply({ items: [] });
  api.reply({ items: [createSnippetFixture.ok({ title: "Payments" })] });
  const view = renderComponent(teamElement(<Sources />));
  fireEvent.click(await view.findByRole("button", { name: "Remove" }));
  fireEvent.click(await view.findByRole("button", { name: /cancel/i }));
  expect(view.getByText("Payments")).toBeVisible();
  expect(api.calls("deleteQuillsSnippet")).toHaveLength(0);
});
