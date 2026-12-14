import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { ReleaseStatusSlot } from "./release-status-slot";
import type { AssistantReleaseSummary } from "./release-types";

const release: AssistantReleaseSummary = {
  id: "rel_1",
  version: 3,
  name: "Spring rollout",
  notes: null,
  status: "live",
  rolloutPercent: 100,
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

describe("ReleaseStatusSlot", () => {
  it("renders version badge and release name when active", () => {
    const view = renderComponent(
      <ReleaseStatusSlot
        label="Live"
        tone="success"
        release={release}
        emptyText="No live release"
      />,
    );

    expect(view.getByText("Live")).toBeInTheDocument();
    expect(view.getByText("v3")).toBeInTheDocument();
    expect(view.getByText("Spring rollout")).toBeInTheDocument();
  });

  it("renders emptyText when no release is active", () => {
    const view = renderComponent(
      <ReleaseStatusSlot
        label="Canary (0%)"
        tone="warning"
        release={null}
        emptyText="No canary active"
      />,
    );

    expect(view.getByText("No canary active")).toBeInTheDocument();
  });
});
