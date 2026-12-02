import { describe, expect, it } from "vite-plus/test";
import { excludePriorShipped, summarizePriorReleases } from "./new-candidates";

const prior: Parameters<typeof summarizePriorReleases>[0] = [
  // Ref-tracked release: only its refs block re-shipping; its task stays re-shippable via a new ref.
  {
    source: "github_release",
    status: "shipped",
    taskIds: ["t1"],
    shippedRefs: ["pr-1"],
  },
  // Legacy release without refs: its tasks are blocked outright.
  { source: "manual", status: "shipped", taskIds: ["t2"], shippedRefs: [] },
  // Deployment draft: ignored for release/tag sources.
  {
    source: "github_deployment",
    status: "draft",
    taskIds: ["t3"],
    shippedRefs: ["pr-3"],
  },
];

describe("summarizePriorReleases", () => {
  it("skips deployment drafts only when asked", () => {
    const ignoring = summarizePriorReleases(prior, true);
    expect([...ignoring.shippedRefs]).toEqual(["pr-1"]);
    expect([...ignoring.legacyTaskIds]).toEqual(["t2"]);
    expect([...ignoring.allTaskIds]).toEqual(["t1", "t2"]);

    const counting = summarizePriorReleases(prior, false);
    expect([...counting.shippedRefs]).toEqual(["pr-1", "pr-3"]);
    expect([...counting.allTaskIds]).toEqual(["t1", "t2", "t3"]);
  });
});

describe("excludePriorShipped", () => {
  const summary = summarizePriorReleases(prior, true);

  it("filters refs by prior refs and legacy tasks, and extra task ids by every prior task", () => {
    const refs = [
      { taskId: "t1", ref: "pr-1" },
      { taskId: "t1", ref: "pr-9" },
      { taskId: "t2", ref: "pr-8" },
      { taskId: "t4", ref: "pr-4" },
    ];
    expect(
      excludePriorShipped(
        ["t1", "t5", ""],
        refs,
        ["t1", "t2", "t4", "t5"],
        summary,
      ),
    ).toEqual({ taskIds: ["t1", "t4", "t5"], shippedRefs: ["pr-9", "pr-4"] });
  });

  it("filters bare task ids by every prior task when there are no refs", () => {
    expect(
      excludePriorShipped(["t1", "t3", "t6"], [], ["t1", "t3", "t6"], summary),
    ).toEqual({
      taskIds: ["t3", "t6"],
      shippedRefs: [],
    });
  });
});
