import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderComponent, teamElement } from "../../test/render";
import { getAssistantSettingsFixture } from "../../api/team/get-assistant-settings.fixture";
import { EmbeddingBackfill } from "./embedding-backfill";
it("surfaces a refused embedding request and allows retry", async () => {
  const api = mockApi();
  const settings = getAssistantSettingsFixture.ok({
    embeddingsConfigured: true,
  });
  api.reply(settings);
  api.reply({}, 409);
  api.reply({});
  api.reply(settings);
  const view = renderComponent(teamElement(<EmbeddingBackfill />));
  const button = await view.findByRole("button", {
    name: "Embed existing content",
  });
  fireEvent.click(button);
  expect(await view.findByText(/Could not request embeddings/)).toBeVisible();
  fireEvent.click(button);
  expect(await view.findByText("Embedding request queued.")).toBeVisible();
  expect(api.calls("requestQuillsEmbeddingBackfill")).toHaveLength(2);
});
