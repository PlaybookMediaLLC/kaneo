import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createOperatorProposalFixture } from "../../api/team/create-operator-proposal.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { OperatorProposalDialog } from "./operator-proposal-dialog";

describe("OperatorProposalDialog", () => {
  it("submits a seeded KB article proposal via PortalForm", async () => {
    const api = mockApi();
    api.reply(createOperatorProposalFixture.ok({ id: "prop_new" }));

    const onOpenChange = vi.fn();
    const onCreated = vi.fn();
    const view = renderComponent(
      <TeamRuntimeProvider
        value={{
          workspaceId: "ws_1",
          viewer: { kind: "user", id: "user_1" },
          permissions: {
            read: true,
            create: true,
            update: true,
            delete: true,
            manageSettings: true,
            viewRevenue: true,
          },
        }}
      >
        <OperatorProposalDialog
          workspaceId="ws_1"
          open
          seed={{
            targetType: "kb_article",
            action: "create",
            title: "Add refund guide",
            rationale: "Addresses refund spike",
            diffAfter: {
              title: "Refund policy",
              content: "Refunds are processed in 5 business days.",
            },
          }}
          onOpenChange={onOpenChange}
          onCreated={onCreated}
        />
      </TeamRuntimeProvider>,
    );

    fireEvent.click(view.getByRole("button", { name: "Create proposal" }));
    await waitFor(() =>
      expect(api.calls("createQuillsOperatorProposal")).toHaveLength(1),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onCreated).toHaveBeenCalledTimes(1);
  });
});
