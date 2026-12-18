import { StatusEditor } from "./status-editor";
import { createTicketStatusFixture } from "../../api/team/create-ticket-status.fixture";
import { mockApi } from "../../test/mock-api";
import { fill, press } from "../../test/actions";
import { teamElement, renderComponent } from "../../test/render";
import { waitFor } from "@testing-library/react";
import { it, vi, expect } from "vite-plus/test";
it("creates an internal status", async () => {
  const api = mockApi();
  api.reply(createTicketStatusFixture.ok());
  const done = vi.fn();
  renderComponent(teamElement(<StatusEditor close={done} />));
  fill("Name", "Review");
  press("Save changes");
  await waitFor(() => expect(done).toHaveBeenCalledOnce());
  expect(await api.calls("createQuillsTicketStatus")[0]!.json()).toMatchObject({
    name: "Review",
    category: "open",
    publicStage: null,
  });
});
