import { TicketTypes } from "./ticket-types";
import { createTicketTypeFixture } from "../../api/team/create-ticket-type.fixture";
import { mockApi } from "../../test/mock-api";
import { press } from "../../test/actions";
import { teamElement, renderComponent } from "../../test/render";
import { waitFor } from "@testing-library/react";
import { it, expect } from "vite-plus/test";
it("promotes the type and prevents archival", async () => {
  const api = mockApi();
  const item = createTicketTypeFixture.ok();
  api.reply({ items: [item] });
  api.reply({ ...item, isDefault: true });
  api.reply({ items: [{ ...item, isDefault: true }] });
  const v = renderComponent(teamElement(<TicketTypes />));
  await v.findByText("Make default");
  press("Make default");
  await waitFor(() => expect(v.queryByText("Archive")).toBeNull());
  expect(await api.calls("updateQuillsTicketType")[0]!.json()).toEqual({
    isDefault: true,
  });
});
