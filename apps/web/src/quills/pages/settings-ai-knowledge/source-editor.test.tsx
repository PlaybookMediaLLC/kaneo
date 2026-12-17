import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderComponent, teamElement } from "../../test/render";
import { createSnippetFixture } from "../../api/team/create-snippet.fixture";
import { SourceEditor } from "./source-editor";
it("retains a team's answer audience when updating the content", async () => {
  const api = mockApi(),
    close = vi.fn();
  const existing = createSnippetFixture.ok({
    title: "Billing",
    content: "Original",
    audience: "team",
  });
  api.reply({ ...existing, content: "Revised" });
  const view = renderComponent(
    teamElement(<SourceEditor editor={existing} close={close} />),
  );
  const answer = await view.findByLabelText("Answer");
  expect(answer).toHaveValue("Original");
  fireEvent.change(answer, { target: { value: " Revised " } });
  fireEvent.click(view.getByRole("button", { name: "Save source" }));
  await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
  expect(await api.calls("updateQuillsSnippet")[0]!.json()).toEqual({
    title: "Billing",
    content: "Revised",
    audience: "team",
  });
});
