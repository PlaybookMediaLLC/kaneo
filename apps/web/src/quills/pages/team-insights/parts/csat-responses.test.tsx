import { it, expect } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { fireEvent } from "@testing-library/react";
import { mockApi } from "../../../test/mock-api";
import { choose } from "../../../test/actions";
import { listCsatResponsesFixture } from "../../../api/team/list-csat-responses.fixture";
import { CsatResponses } from "./csat-responses";
it("opens the correct conversation and preserves filters across pages", async () => {
  const api = mockApi();
  const row = {
    rating: 2,
    comment: "Please follow up",
    visitorName: "Ada",
    channel: "email",
    subject: "Payments",
    submittedAt: "2026-01-02T01:23:00.000Z",
    agent: null,
    team: null,
    conversationId: "conversation_test_1",
  };
  api.reply(listCsatResponsesFixture.ok());
  api.reply(
    listCsatResponsesFixture.ok({
      items: [row],
      nextCursor: row.conversationId,
    }),
  );
  api.reply(
    listCsatResponsesFixture.ok({
      items: [
        {
          ...row,
          subject: "Second case",
          conversationId: "conversation_test_2",
        },
      ],
    }),
  );
  const view = renderComponent(
    teamElement(
      <CsatResponses
        workspaceId="workspace_test_1"
        query={{ from: "2026-01-01T00:00:00Z", to: "2026-02-01T00:00:00Z" }}
      />,
    ),
  );
  await view.findByText(/No responses match/);
  await choose("All ratings", "2 out of 5");
  expect(
    await view.findByRole("link", { name: /Please follow up/ }),
  ).toHaveAttribute(
    "href",
    "/feedback/workspace_test_1/conversations/conversation_test_1",
  );
  fireEvent.click(view.getByRole("button", { name: "Load more" }));
  await view.findByText("Second case");
  const [first, second] = view.getAllByRole("link");
  first!.focus();
  fireEvent.keyDown(first!, { key: "j" });
  expect(second).toHaveFocus();
  fireEvent.keyDown(second!, { key: "k" });
  expect(first).toHaveFocus();
  const search = new URL(api.calls("listQuillsCsatResponses")[2]!.url)
    .searchParams;
  expect(search.get("cursor")).toBe(row.conversationId);
  expect(search.get("rating")).toBe("2");
  expect(view.queryByRole("button", { name: "Load more" })).toBeNull();
});
