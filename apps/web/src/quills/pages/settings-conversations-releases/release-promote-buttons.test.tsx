import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { TooltipProvider } from "../../ui/upstream";
import { ReleasePromoteButtons } from "./release-promote-buttons";
import type { AssistantReleaseSummary } from "./release-types";

const release: AssistantReleaseSummary = {
  id: "rel_1",
  version: 1,
  name: "Initial release",
  notes: null,
  status: "draft",
  rolloutPercent: 0,
  snapshotDigest: "abcdef1234567890",
  evalRunId: "eval_1",
  parentReleaseId: null,
  createdByPrincipalId: null,
  publishedByPrincipalId: null,
  publishedAt: null,
  rolledBackAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("ReleasePromoteButtons", () => {
  it("invokes onPromote with the selected rollout target", () => {
    const onPromote = vi.fn();
    const view = renderComponent(
      <TooltipProvider>
        <ReleasePromoteButtons
          release={release}
          disabledReason={null}
          promoteDisabled={false}
          onPromote={onPromote}
        />
      </TooltipProvider>,
    );

    fireEvent.click(
      view.getByRole("button", { name: "Promote to Canary 10%" }),
    );
    expect(onPromote).toHaveBeenCalledWith("rel_1", "canary", 10);

    fireEvent.click(view.getByRole("button", { name: "Promote to Live 100%" }));
    expect(onPromote).toHaveBeenCalledWith("rel_1", "live", 100);
  });

  it("disables promotion buttons when disabledReason is present", () => {
    const view = renderComponent(
      <TooltipProvider>
        <ReleasePromoteButtons
          release={release}
          disabledReason="Run eval first"
          promoteDisabled
          onPromote={vi.fn()}
        />
      </TooltipProvider>,
    );

    expect(
      view.getByRole("button", { name: "Promote to Live 100%" }),
    ).toBeDisabled();
  });
});
