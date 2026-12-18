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
            subject: null,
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

  it("displays conversation subject with truncated ID subtitle when subject is provided", () => {
    const view = renderComponent(
      <SpendBreakdownTables
        workspaceId="ws-1"
        byStep={[]}
        topConversations={[
          {
            conversationId: "conversation_01m9v3hexje05sqxsqhwhwgatz",
            subject: "Billing invoice discrepancy",
            calls: 5,
            totalTokens: 9000,
            spendUsd: 0.42,
          },
        ]}
      />,
    );

    const link = view.getByRole("link", {
      name: "Billing invoice discrepancy",
    });
    expect(link).toHaveAttribute(
      "href",
      "/feedback/ws-1/conversations/conversation_01m9v3hexje05sqxsqhwhwgatz",
    );
    expect(link).toHaveAttribute(
      "title",
      "conversation_01m9v3hexje05sqxsqhwhwgatz",
    );
    expect(view.getByText("conversation_01m9v3hex…")).toBeInTheDocument();
  });
});
