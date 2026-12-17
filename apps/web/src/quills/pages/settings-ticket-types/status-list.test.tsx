import { StatusList } from "./status-list";
import { createTicketStatusFixture } from "../../api/team/create-ticket-status.fixture";
import { renderComponent } from "../../test/render";
import { it, vi, expect } from "vite-plus/test";
it("protects the default status", async () => {
  const item = createTicketStatusFixture.ok({ name: "New", isDefault: true });
  const v = renderComponent(
    <StatusList
      items={[item]}
      busy={false}
      edit={vi.fn()}
      move={vi.fn()}
      confirm={vi.fn()}
    />,
  );
  expect(v.queryByText("Delete")).toBeNull();
  expect(v.getByRole("button", { name: "Move down" })).toBeDisabled();
});
