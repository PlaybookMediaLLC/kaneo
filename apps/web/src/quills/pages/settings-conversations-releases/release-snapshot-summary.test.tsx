import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { ReleaseSnapshotSummary } from "./release-snapshot-summary";

describe("ReleaseSnapshotSummary", () => {
  it("renders counts for skills, guidance rules, decline topics, and channels", () => {
    const view = renderComponent(
      <ReleaseSnapshotSummary
        summary={{
          schemaVersion: 1,
          skillCount: 3,
          guidanceRuleCount: 2,
          declineTopicCount: 1,
          channelCount: 4,
          skills: [],
          guidanceRules: [],
          declineTopics: [],
          channels: [],
        }}
      />,
    );

    expect(view.getByText("Snapshotted configuration")).toBeInTheDocument();
    expect(view.getByText("3 skills")).toBeInTheDocument();
    expect(view.getByText("2 guidance rules")).toBeInTheDocument();
    expect(view.getByText("1 decline topics")).toBeInTheDocument();
    expect(view.getByText("4 channels")).toBeInTheDocument();
  });
});
