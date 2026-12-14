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
});
