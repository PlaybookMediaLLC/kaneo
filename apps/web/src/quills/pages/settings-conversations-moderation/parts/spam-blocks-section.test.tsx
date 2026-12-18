import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { SpamBlocksSection } from "./spam-blocks-section";

it("renders existing blocklist entries returned by the API", async () => {
  const api = mockApi();
  api.reply({
    items: [
      {
        id: "sb_1",
        kind: "email_domain",
        value: "spam.example",
        reason: "Abuse",
      },
    ],
  });
  const view = renderComponent(
    teamElement(<SpamBlocksSection workspaceId="w1" />),
  );
  expect(await view.findByText("spam.example")).toBeInTheDocument();
  expect(view.getByText("Abuse")).toBeInTheDocument();
});
