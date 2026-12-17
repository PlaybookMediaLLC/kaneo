import { TicketStatuses } from "./ticket-statuses";
import { createTicketStatusFixture } from "../../api/team/create-ticket-status.fixture";
import { mockApi } from "../../test/mock-api";
import { press } from "../../test/actions";
import { teamElement, renderComponent } from "../../test/render";
import { it, expect } from "vite-plus/test";
it("waits for confirmation before deleting", async () => {
  const api = mockApi();
  api.reply({ items: [createTicketStatusFixture.ok({ name: "Review" })] });
  const v = renderComponent(teamElement(<TicketStatuses />));
  await v.findByText("Review");
  press("Delete");
  await v.findByRole("alertdialog");
  expect(api.calls("deleteQuillsTicketStatus")).toHaveLength(0);
});
