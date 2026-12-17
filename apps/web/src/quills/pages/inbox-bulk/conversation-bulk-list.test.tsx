import { fireEvent } from "@testing-library/react";
import { it, expect } from "vite-plus/test";
import { getConversationFixture } from "../../api/team/get-conversation.fixture";
import { renderComponent, teamElement } from "../../test/render";
import { ConversationBulkList } from "./conversation-bulk-list";
import { SelectRow } from "./select-row";

it("clears selection when the list changes between open and spam", async () => {
  const item = getConversationFixture.ok();
  const render = (status: "open" | "spam", update = true) =>
    teamElement(
      <ConversationBulkList
        items={[item]}
        active={null}
        context={{ status, view: "all" }}
      >
        <SelectRow id={item.id} name="Subject">
          <span>Subject</span>
        </SelectRow>
      </ConversationBulkList>,
      { update },
    );
  const view = renderComponent(render("open", false));
  expect(view.queryByRole("checkbox")).toBeNull();
  view.rerender(render("open"));
  const check = () => view.getByRole("checkbox", { name: "Select Subject" });
  fireEvent.click(check());
  expect(check()).toBeChecked();
  view.rerender(render("spam"));
  expect(check()).not.toBeChecked();
  fireEvent.click(check());
  fireEvent.click(view.getByRole("button", { name: "Bulk actions" }));
  expect(await view.findByText("Restore from spam")).toBeVisible();
  expect(view.queryByText("Close")).toBeNull();
});
