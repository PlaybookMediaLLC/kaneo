import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect } from "vite-plus/test";
import { createAssistantReleaseFixture } from "../../api/team/create-assistant-release.fixture";
import { diffAssistantReleaseFixture } from "../../api/team/diff-assistant-release.fixture";
import { getAssistantReleaseFixture } from "../../api/team/get-assistant-release.fixture";
import { listAssistantEvalRunsFixture } from "../../api/team/list-assistant-eval-runs.fixture";
import { listAssistantReleasesFixture } from "../../api/team/list-assistant-releases.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { meta } from "./meta";
import { SettingsConversationsReleasesPage } from "./settings-conversations-releases-page";

const sampleRelease = {
  id: "rel_1",
  version: 1,
  name: "Initial draft",
  notes: "First bundle",
  status: "draft" as const,
  rolloutPercent: 0,
  snapshotDigest: "abcdef1234567890",
  evalRunId: null,
  parentReleaseId: null,
  createdByPrincipalId: null,
  publishedByPrincipalId: null,
  publishedAt: null,
  rolledBackAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

let api: ReturnType<typeof mockApi>;
const prepareReady = () => {
  api = mockApi();
  api.reply(listAssistantReleasesFixture.ok({ items: [sampleRelease] }));
  api.reply(listAssistantEvalRunsFixture.ok({ items: [] }));
  api.reply(
    getAssistantReleaseFixture.ok({
      id: "rel_1",
      version: 1,
      name: "Initial draft",
    }),
  );
  api.reply(diffAssistantReleaseFixture.ok({ releaseId: "rel_1" }));
};

describe("SettingsConversationsReleasesPage", () => {
  describePageContract(meta, SettingsConversationsReleasesPage, {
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
        api.reply(listAssistantReleasesFixture.ok({ items: [] }));
        api.reply(listAssistantEvalRunsFixture.ok({ items: [] }));
      },
    },
    ready: {
      prepare: prepareReady,
      assert: async (view) => {
        expect(
          await view.findByRole("button", { name: /v1 — Initial draft/i }),
        ).toBeInTheDocument();
      },
    },
    done: {
      prepare: () => {
        prepareReady();
        const created = {
          ...sampleRelease,
          id: "rel_2",
          version: 2,
          name: "Refund update",
        };
        api.reply(
          createAssistantReleaseFixture.ok({
            id: "rel_2",
            version: 2,
            name: "Refund update",
          }),
        );
        api.reply(
          listAssistantReleasesFixture.ok({ items: [sampleRelease, created] }),
        );
        api.reply(
          getAssistantReleaseFixture.ok({
            id: "rel_2",
            version: 2,
            name: "Refund update",
          }),
        );
        api.reply(diffAssistantReleaseFixture.ok({ releaseId: "rel_2" }));
      },
      act: async (view) => {
        await view.findByRole("button", { name: /v1 — Initial draft/i });
        fireEvent.click(
          view.getByRole("button", { name: "Create draft bundle" }),
        );
        fireEvent.change(await view.findByLabelText("Release name"), {
          target: { value: "Refund update" },
        });
        fireEvent.click(view.getByRole("button", { name: "Create draft" }));
      },
      assert: async (view) => {
        await waitFor(() =>
          expect(api.calls("createQuillsAssistantRelease")).toHaveLength(1),
        );
        expect(
          await view.findByRole("button", { name: /v2 — Refund update/i }),
        ).toBeInTheDocument();
      },
    },
  });
});
