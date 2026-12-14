import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { ReleaseStatusBanner } from "./release-status-banner";
import type { AssistantReleaseSummary } from "./release-types";

const makeRelease = (
  overrides: Partial<AssistantReleaseSummary> = {},
): AssistantReleaseSummary => ({
  id: "rel_1",
  version: 1,
  name: "Baseline",
  notes: null,
  status: "archived",
  rolloutPercent: 0,
  snapshotDigest: "digest_1",
  evalRunId: null,
  parentReleaseId: null,
  createdByPrincipalId: null,
  publishedByPrincipalId: null,
  publishedAt: null,
  rolledBackAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

describe("ReleaseStatusBanner", () => {
  it("renders empty live and canary states when no releases are active", () => {
    const view = renderComponent(
      <ReleaseStatusBanner
        liveRelease={null}
        canaryRelease={null}
        allReleases={[]}
        canManage
        rollingBack={false}
        onRollback={vi.fn(async () => undefined)}
      />,
    );

    expect(
      view.getByText(/No live release published yet/i),
    ).toBeInTheDocument();
    expect(view.getByText("No active canary rollout.")).toBeInTheDocument();
  });

  it("confirms rollback for active canary release with a parent", async () => {
    const onRollback = vi.fn(async () => undefined);
    const parent = makeRelease({ id: "rel_1", version: 1, status: "live" });
    const canary = makeRelease({
      id: "rel_2",
      version: 2,
      name: "Canary build",
      status: "canary",
      rolloutPercent: 10,
      parentReleaseId: "rel_1",
    });

    const view = renderComponent(
      <ReleaseStatusBanner
        liveRelease={parent}
        canaryRelease={canary}
        allReleases={[parent, canary]}
        canManage
        rollingBack={false}
        onRollback={onRollback}
      />,
    );

    expect(view.getByText("Canary (10%)")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: "Rollback" }));
    fireEvent.click(
      await view.findByRole("button", { name: "Confirm rollback" }),
    );
    await waitFor(() => expect(onRollback).toHaveBeenCalledWith("rel_2"));
  });
});
