import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { MagicLinksSection } from "./magic-links-section";

it("creates and displays a newly minted customer magic link", async () => {
  const api = mockApi();
  api.reply({ items: [] });
  api.reply({ url: "https://portal.example/magic/tok_123" });
  api.reply({ items: [] });
  const view = renderComponent(
    teamElement(<MagicLinksSection workspaceId="w1" conversationId="c1" />),
  );
  fireEvent.click(
    await view.findByRole("button", { name: "Create magic link" }),
  );
  expect(
    await view.findByText("https://portal.example/magic/tok_123"),
  ).toBeInTheDocument();
});
