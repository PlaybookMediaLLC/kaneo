import { TypeRow } from "./type-row";
import { createTicketTypeFixture } from "../../api/team/create-ticket-type.fixture";
import { press } from "../../test/actions";
import { renderComponent } from "../../test/render";
import { it, vi, expect } from "vite-plus/test";
it("offers only restore when archived", async () => {
  const restore = vi.fn();
  const item = createTicketTypeFixture.ok({ archived: true });
  const v = renderComponent(
    <TypeRow
      item={item}
      restore={restore}
      pending={false}
      edit={vi.fn()}
      archive={vi.fn()}
      promote={vi.fn()}
    />,
  );
  expect(v.queryByText("Edit")).toBeNull();
  press("Restore");
  expect(restore).toHaveBeenCalledOnce();
});
