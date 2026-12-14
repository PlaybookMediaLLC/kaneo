import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { ReleasePromoteControls } from "./release-promote-controls";
import type { AssistantReleaseSummary } from "./release-types";

const baseRelease: AssistantReleaseSummary = {
  id: "rel_2",
  version: 2,
  name: "Candidate",
  notes: null,
  status: "draft",
  rolloutPercent: 0,
  snapshotDigest: "abcdef1234567890",
  evalRunId: "eval_1",
  parentReleaseId: "rel_1",
  createdByPrincipalId: null,
  publishedByPrincipalId: null,
  publishedAt: null,
  rolledBackAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("ReleasePromoteControls", () => {
  it("runs eval and promotes when eval gate has passed", () => {
    const onRunEval = vi.fn();
    const onPromote = vi.fn();
    const view = renderComponent(
      <ReleasePromoteControls
        release={baseRelease}
        allReleases={[baseRelease]}
        evalState="passed"
        canManage
        runningEval={false}
        promoting={false}
        rollingBack={false}
        onRunEval={onRunEval}
        onPromote={onPromote}
        onRollback={vi.fn(async () => undefined)}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: "Run pre-release eval" }));
    expect(onRunEval).toHaveBeenCalledWith("rel_2");

    fireEvent.click(
      view.getByRole("button", { name: "Promote to Canary 10%" }),
    );
    expect(onPromote).toHaveBeenCalledWith("rel_2", "canary", 10);

    fireEvent.click(view.getByRole("button", { name: "Promote to Live 100%" }));
    expect(onPromote).toHaveBeenCalledWith("rel_2", "live", 100);
  });

  it("disables promotion until eval passes and confirms rollback for archived release", async () => {
    const onRollback = vi.fn(async () => undefined);
    const archived: AssistantReleaseSummary = {
      ...baseRelease,
      status: "archived",
    };
    const view = renderComponent(
      <ReleasePromoteControls
        release={archived}
        allReleases={[archived]}
        evalState="not_run"
        canManage
        runningEval={false}
        promoting={false}
        rollingBack={false}
        onRunEval={vi.fn()}
        onPromote={vi.fn()}
        onRollback={onRollback}
      />,
    );

    expect(
      view.getByRole("button", { name: "Promote to Live 100%" }),
    ).toBeDisabled();

    fireEvent.click(view.getByRole("button", { name: "Restore this release" }));
    fireEvent.click(
      await view.findByRole("button", { name: "Confirm rollback" }),
    );
    await waitFor(() => expect(onRollback).toHaveBeenCalledWith("rel_2"));
  });
});
