import { expect, it } from "vite-plus/test";
import { getConversationFixture } from "../../../api/team/get-conversation.fixture";
import { renderComponent } from "../../../test/render";
import { ConversationTitle } from "./conversation-title";

it("keeps a focusable loading heading, then shows the customer, tags, subject and current snooze", () => {
  const view = renderComponent(<ConversationTitle name="Rae" />);
  expect(
    view.getByRole("heading", { name: "Conversation", level: 1 }),
  ).toHaveAttribute("tabindex", "-1");
  const conversation = getConversationFixture.ok({
    status: "snoozed",
    tags: [{ id: "tag_1", name: "VIP", color: "#f59e0b" }],
    subject: "Missing delivery",
  });
  view.rerender(<ConversationTitle name="Rae" conversation={conversation} />);
  expect(view.getByRole("heading", { name: "Rae", level: 1 })).toBeVisible();
  expect(view.getByText("Snoozed until they reply")).toBeVisible();
  expect(view.getByLabelText("Tags")).toHaveTextContent("VIP");
  expect(view.getByText("Missing delivery")).toBeVisible();
  view.rerender(
    <ConversationTitle
      name="Rae"
      conversation={{ ...conversation, status: "open" }}
    />,
  );
  expect(view.queryByText(/Snoozed until/)).toBeNull();
});
