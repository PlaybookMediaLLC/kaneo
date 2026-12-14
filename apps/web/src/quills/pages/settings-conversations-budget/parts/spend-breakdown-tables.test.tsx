import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { SpendBreakdownTables } from "./spend-breakdown-tables";

describe("SpendBreakdownTables", () => {
  it("shows empty messages when there is no monthly usage", () => {
    const view = renderComponent(
      <SpendBreakdownTables
        workspaceId="ws-1"
        byStep={[]}
        topConversations={[]}
      />,
    );
    expect(view.getAllByText("No AI usage recorded this month.")).toHaveLength(
      2,
    );
  });

  it("renders spend by step and links top conversations", () => {
    const view = renderComponent(
      <SpendBreakdownTables
        workspaceId="ws-1"
        byStep={[
          {
            step: "copilot_draft",
            calls: 12,
            totalTokens: 24000,
            spendUsd: 0.3456,
          },
        ]}
        topConversations={[
          {
            conversationId: "conv-99",
            calls: 3,
            totalTokens: 6000,
            spendUsd: 1.25,
          },
        ]}
      />,
    );
    expect(view.getByText("copilot_draft")).toBeInTheDocument();
    expect(view.getByText("$0.3456")).toBeInTheDocument();
    expect(view.getByRole("link", { name: "conv-99" })).toHaveAttribute(
      "href",
      "/feedback/ws-1/conversations/conv-99",
    );
    expect(view.getByText("$1.25")).toBeInTheDocument();
  });
});
