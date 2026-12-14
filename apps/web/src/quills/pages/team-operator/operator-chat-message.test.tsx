import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { OperatorChatMessage } from "./operator-chat-message";

describe("OperatorChatMessage", () => {
  it("renders operator markdown responses and user messages with evidence", () => {
    const view = renderComponent(
      <OperatorChatMessage
        message={{
          id: "msg_1",
          threadId: "th_1",
          authorPrincipalId: null,
          role: "operator",
          content: "Escalations increased by **25%**.",
          evidence: [{ kind: "spike", id: "sp_1", label: "Escalation spike" }],
          createdAt: "2026-01-01T00:00:00.000Z",
        }}
      />,
    );

    expect(view.getByText("Operator")).toBeInTheDocument();
    expect(view.getByText("25%")).toBeInTheDocument();
    expect(view.getByText("Escalation spike")).toBeInTheDocument();
  });
});
