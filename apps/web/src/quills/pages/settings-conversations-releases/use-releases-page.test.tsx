import { act, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vite-plus/test";
import { createAssistantReleaseFixture } from "../../api/team/create-assistant-release.fixture";
import { diffAssistantReleaseFixture } from "../../api/team/diff-assistant-release.fixture";
import { getAssistantReleaseFixture } from "../../api/team/get-assistant-release.fixture";
import { listAssistantEvalRunsFixture } from "../../api/team/list-assistant-eval-runs.fixture";
import { listAssistantReleasesFixture } from "../../api/team/list-assistant-releases.fixture";
import { runAssistantReleaseEvalFixture } from "../../api/team/run-assistant-release-eval.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useReleasesPage } from "./use-releases-page";

function wrapper({ children }: { children: ReactNode }) {
  return (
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
      {children}
    </TeamRuntimeProvider>
  );
}

describe("useReleasesPage", () => {
  it("loads releases and updates local eval runs after running pre-release eval", async () => {
    const api = mockApi();
    const item = {
      id: "rel_1",
      version: 1,
      name: "Initial draft",
      notes: null,
      status: "draft" as const,
      rolloutPercent: 0,
      snapshotDigest: "digest_abc",
      evalRunId: null,
      parentReleaseId: null,
      createdByPrincipalId: null,
      publishedByPrincipalId: null,
      publishedAt: null,
      rolledBackAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    api.reply(listAssistantReleasesFixture.ok({ items: [item] }));
    api.reply(listAssistantEvalRunsFixture.ok({ items: [] }));
    api.reply(getAssistantReleaseFixture.ok({ id: "rel_1", version: 1 }));
    api.reply(diffAssistantReleaseFixture.ok({ releaseId: "rel_1" }));

    const hook = renderQuillsHook(() => useReleasesPage("ws_1"), {
      initialProps: undefined,
      wrapper,
    });

    await waitFor(() =>
      expect(hook.result.current.selectedRelease?.id).toBe("rel_1"),
    );

    api.reply(
      runAssistantReleaseEvalFixture.ok({
        releaseId: "rel_1",
        evalRunId: "eval_99",
        passed: true,
        snapshotDigest: "digest_abc",
      }),
    );
    api.reply(listAssistantReleasesFixture.ok({ items: [item] }));
    api.reply(getAssistantReleaseFixture.ok({ id: "rel_1", version: 1 }));
    api.reply(listAssistantEvalRunsFixture.ok({ items: [] }));

    await act(() => hook.result.current.handleRunEval("rel_1"));
    expect(hook.result.current.evalRunsById.get("eval_99")?.passed).toBe(true);

    api.reply(createAssistantReleaseFixture.ok({ id: "rel_2", version: 2 }));
    api.reply(listAssistantReleasesFixture.ok({ items: [item] }));
    const problem = await act(() =>
      hook.result.current.handleCreate({ name: "Draft 2", notes: null }),
    );
    expect(problem).toBeUndefined();
    expect(api.calls("createQuillsAssistantRelease")).toHaveLength(1);
  });
});
