import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect } from "vite-plus/test";
import { createOperatorThreadFixture } from "../../api/team/create-operator-thread.fixture";
import { getOperatorOverviewFixture } from "../../api/team/get-operator-overview.fixture";
import { getOperatorThreadFixture } from "../../api/team/get-operator-thread.fixture";
import { listOperatorProposalsFixture } from "../../api/team/list-operator-proposals.fixture";
import { listOperatorThreadsFixture } from "../../api/team/list-operator-threads.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { meta } from "./meta";
import { TeamOperatorPage } from "./team-operator-page";

let api: ReturnType<typeof mockApi>;
const prepareReady = () => {
  api = mockApi();
  api.reply(listOperatorThreadsFixture.ok({ items: [] }));
  api.reply(
    getOperatorOverviewFixture.ok({
      summary: {
        conversations: 18,
        aiInvolvements: 12,
        escalations: 2,
        escalationRate: 0.11,
        averageQaScore: 91,
        flaggedQaCount: 1,
        failedQaCount: 0,
        pendingFeedbackSignals: 2,
        pendingKnowledgeSuggestions: 1,
        pendingProposals: 3,
      },
    }),
  );
};

describe("TeamOperatorPage", () => {
  describePageContract(meta, TeamOperatorPage, {
    loading: {
      prepare: () => {
        api = mockApi();
        api.defer(() => undefined);
        api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        api = mockApi();
        api.fail();
        api.fail();
      },
    },
    empty: {
      prepare: () => {
        api = mockApi();
        api.reply(listOperatorThreadsFixture.ok({ items: [] }));
        api.reply(getOperatorOverviewFixture.ok());
        api.reply(listOperatorProposalsFixture.ok({ items: [] }));
      },
      act: async (view) => {
        fireEvent.click(await view.findByRole("tab", { name: /Proposals/i }));
      },
    },
    ready: {
      prepare: prepareReady,
      assert: async (view) => {
        expect(await view.findByText("18")).toBeInTheDocument();
        expect(view.getByText("Active Spikes")).toBeInTheDocument();
      },
    },
    done: {
      prepare: () => {
        prepareReady();
        api.reply(
          createOperatorThreadFixture.ok({
            thread: {
              id: "th_1",
              title: "Why did escalations spike?",
              source: "web",
              externalChannelRef: null,
              createdByPrincipalId: null,
              lastMessageAt: "2026-01-01T00:00:00.000Z",
              createdAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
            },
          }),
        );
        api.reply(listOperatorThreadsFixture.ok({ items: [] }));
        api.reply(
          getOperatorThreadFixture.ok({
            messages: [
              {
                id: "msg_1",
                threadId: "th_1",
                authorPrincipalId: null,
                role: "operator",
                content: "Spike traced to billing retries.",
                evidence: [],
                createdAt: "2026-01-01T00:00:00.000Z",
              },
            ],
          }),
        );
      },
      act: async (view) => {
        fireEvent.change(await view.findByLabelText("Ask Operator"), {
          target: { value: "Why did escalations spike?" },
        });
        fireEvent.click(view.getByRole("button", { name: "Send" }));
      },
      assert: async (view) => {
        await waitFor(() =>
          expect(api.calls("createQuillsOperatorThread")).toHaveLength(1),
        );
        expect(
          await view.findByText("Spike traced to billing retries."),
        ).toBeInTheDocument();
      },
    },
  });
});
