import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { applyOperatorProposalFixture } from "../../api/team/apply-operator-proposal.fixture";
import { listOperatorProposalsFixture } from "../../api/team/list-operator-proposals.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { OperatorProposalsTab } from "./operator-proposals-tab";

describe("OperatorProposalsTab", () => {
  it("loads proposals and applies a pending proposal", async () => {
    const api = mockApi();
    const pending = applyOperatorProposalFixture.ok({
      id: "prop_1",
      title: "Add billing FAQ",
      rationale: "Addresses repeated tickets",
      status: "pending",
    });
    api.reply(listOperatorProposalsFixture.ok({ items: [pending] }));
    api.reply(
      applyOperatorProposalFixture.ok({
        ...pending,
        status: "applied",
      }),
    );
    api.reply(listOperatorProposalsFixture.ok({ items: [] }));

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
        <OperatorProposalsTab workspaceId="ws_1" onNewProposal={vi.fn()} />
      </TeamRuntimeProvider>,
    );

    expect(await view.findByText("Add billing FAQ")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: "Approve & Apply" }));
    const confirmButtons = await view.findAllByRole("button", {
      name: "Approve & Apply",
    });
    fireEvent.click(confirmButtons.at(-1)!);

    await waitFor(() =>
      expect(api.calls("applyQuillsOperatorProposal")).toHaveLength(1),
    );
  });
});
