import { it, expect } from "vite-plus/test";
import { updateConversationViewFixture } from "../../api/team/update-conversation-view.fixture";
import { currentFilters, updatedFilters } from "./saved-filters";
it("keeps non-list rules and removes disabled filters", () => {
  const tag = { field: "tag", value: "tag_1" };
  const view = updateConversationViewFixture.ok({
    filters: {
      rules: [
        tag,
        { field: "unread", value: true },
        { field: "assignee", value: "me" },
      ],
    },
  });
  const current = currentFilters(view);
  expect(current.unread).toBe(true);
  expect(
    updatedFilters(view, {
      ...current,
      unread: false,
      assignee: "any",
      archived: true,
      priority: "urgent",
      sort: "created",
    }),
  ).toEqual({
    sort: "created",
    filters: {
      rules: [
        tag,
        { field: "priority", value: "urgent" },
        { field: "archived", value: true },
      ],
    },
  });
});
