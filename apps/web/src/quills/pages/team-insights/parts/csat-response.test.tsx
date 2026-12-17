import { it, expect } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { CsatResponse } from "./csat-response";
it("provides a named link for anonymous responses without comments or subject", () => {
  const item = {
    rating: 5,
    comment: null,
    visitorName: null,
    channel: "email",
    subject: null,
    submittedAt: "2026-01-02T01:23:00.000Z",
    agent: null,
    team: null,
    conversationId: "conversation_test_1",
  };
  const view = renderComponent(
    <CsatResponse workspaceId="workspace_test_1" item={item} />,
  );
  expect(
    view.getByRole("link", { name: /5 out of 5 Open conversation/ }),
  ).toHaveAttribute(
    "href",
    "/feedback/workspace_test_1/conversations/conversation_test_1",
  );
});
