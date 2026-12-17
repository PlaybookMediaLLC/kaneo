import { TypeEditor } from "./type-editor";
import { createTicketTypeFixture } from "../../api/team/create-ticket-type.fixture";
import { teamElement, renderComponent } from "../../test/render";
import { it, vi, expect } from "vite-plus/test";
it("locks a default type to its category", async () => {
  const item = createTicketTypeFixture.ok({ isDefault: true });
  const v = renderComponent(
    teamElement(<TypeEditor item={item} close={vi.fn()} />),
  );
  expect(v.getByRole("checkbox", { name: "Category default" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  expect(v.getByRole("combobox", { name: "Category" })).toBeDisabled();
});
