import { describe, expect, it, vi } from "vite-plus/test";
import { diffAssistantReleaseFixture } from "../../api/team/diff-assistant-release.fixture";
import { renderComponent } from "../../test/render";
import { ReleaseDiffViewer } from "./release-diff-viewer";

describe("ReleaseDiffViewer", () => {
  it("renders added, changed, and removed items by section", () => {
    const diff = diffAssistantReleaseFixture.ok({
      hasChanges: true,
      skills: {
        added: ["refunds"],
        changed: ["billing"],
        removed: ["legacy"],
        labels: {},
      },
    });
    const view = renderComponent(
      <ReleaseDiffViewer
        diff={diff}
        baseVersionLabel="v1 (Baseline)"
        loading={false}
        problem={null}
        onRetry={vi.fn()}
      />,
    );

    expect(
      view.getByText("Changes compared against v1 (Baseline)"),
    ).toBeInTheDocument();
    expect(view.getByText("Skills")).toBeInTheDocument();
    expect(view.getByText("Added: refunds")).toBeInTheDocument();
    expect(view.getByText("Changed: billing")).toBeInTheDocument();
    expect(view.getByText("Removed: legacy")).toBeInTheDocument();
  });

  it("renders empty diff message when there are no changes", () => {
    const view = renderComponent(
      <ReleaseDiffViewer
        diff={diffAssistantReleaseFixture.ok({ hasChanges: false })}
        baseVersionLabel={null}
        loading={false}
        problem={null}
        onRetry={vi.fn()}
      />,
    );

    expect(
      view.getByText("Initial snapshot (no baseline live release)"),
    ).toBeInTheDocument();
    expect(
      view.getByText(
        "No configuration differences compared to the baseline release.",
      ),
    ).toBeInTheDocument();
  });

  it("does not flash the initial-snapshot baseline text while loading", () => {
    const view = renderComponent(
      <ReleaseDiffViewer
        diff={undefined}
        baseVersionLabel={null}
        loading={true}
        problem={null}
        onRetry={vi.fn()}
      />,
    );

    expect(
      view.queryByText("Initial snapshot (no baseline live release)"),
    ).toBeNull();
  });

  it("renders human-readable labels when present on diff sections", () => {
    const diff = diffAssistantReleaseFixture.ok({
      hasChanges: true,
      skills: {
        added: ["skill_01abc"],
        changed: ["skill_01def"],
        removed: [],
        labels: {
          skill_01abc: "Billing Refund Policy",
          skill_01def: "SSO Troubleshooting",
        },
      },
    });
    const view = renderComponent(
      <ReleaseDiffViewer
        diff={diff}
        baseVersionLabel="v1 (Baseline)"
        loading={false}
        problem={null}
        onRetry={vi.fn()}
      />,
    );

    const addedBadge = view.getByText("Added: Billing Refund Policy");
    expect(addedBadge).toBeInTheDocument();
    expect(addedBadge).toHaveAttribute("title", "skill_01abc");
    expect(view.getByText("Changed: SSO Troubleshooting")).toBeInTheDocument();
  });
});
