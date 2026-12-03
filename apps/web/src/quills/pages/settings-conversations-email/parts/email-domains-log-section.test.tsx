import { describe, expect, it } from "vite-plus/test";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { renderComponent } from "../../../test/render";
import { EmailDomainsLogSection } from "./email-domains-log-section";

const teamValue = {
  workspaceId: "ws_1",
  viewer: { kind: "user" as const, id: "user_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
    viewRevenue: true,
    commentInternal: true,
  },
};

describe("EmailDomainsLogSection", () => {
  it("renders empty states when there are no domains or delivery logs", () => {
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <EmailDomainsLogSection workspaceId="ws_1" domains={[]} />
      </TeamRuntimeProvider>,
    );
    expect(view.getByText(/No sending domains/i)).toBeVisible();
    expect(view.getByText(/No email yet/i)).toBeVisible();
  });

  it("renders recent delivery log entries with subject and status badge", () => {
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <EmailDomainsLogSection
          workspaceId="ws_1"
          domains={[]}
          log={{
            items: [
              {
                id: "log_1",
                direction: "outbound",
                emailType: "ConversationReplyEmail",
                provider: null,
                subject: "Invoice follow-up",
                address: "billing@acme.test",
                status: "delivered",
                conversationId: null,
                ticketId: null,
                postId: null,
                createdAt: "2026-01-01T00:00:00.000Z",
              },
            ],
          }}
        />
      </TeamRuntimeProvider>,
    );
    expect(view.getByText("Invoice follow-up")).toBeVisible();
    expect(view.getByText("delivered")).toBeVisible();
  });
});
