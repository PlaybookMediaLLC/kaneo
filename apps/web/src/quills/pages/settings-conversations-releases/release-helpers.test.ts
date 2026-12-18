import { describe, expect, it } from "vite-plus/test";
import {
  canRollbackRelease,
  EVAL_GATE_KEY,
  formatReleaseTime,
  RELEASE_STATUS_KEY,
  resolveEvalGateState,
  type KnownEvalRun,
} from "./release-helpers";
import type { AssistantReleaseSummary } from "./release-types";

const makeRelease = (
  overrides: Partial<AssistantReleaseSummary> = {},
): AssistantReleaseSummary => ({
  id: "rel_1",
  version: 1,
  name: "Initial release",
  notes: null,
  status: "draft",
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
  ...overrides,
});

describe("release-helpers", () => {
  it("resolves eval gate state for missing, matched, stale, failed, and active releases", () => {
    const map = new Map<string, KnownEvalRun>([
      [
        "eval_ok",
        { id: "eval_ok", passed: true, promptDigest: "abcdef1234567890" },
      ],
      [
        "eval_fail",
        { id: "eval_fail", passed: false, promptDigest: "abcdef1234567890" },
      ],
      ["eval_stale", { id: "eval_stale", passed: true, promptDigest: "old" }],
    ]);

    expect(resolveEvalGateState(makeRelease(), map)).toBe("not_run");
    expect(
      resolveEvalGateState(makeRelease({ evalRunId: "eval_ok" }), map),
    ).toBe("passed");
    expect(
      resolveEvalGateState(makeRelease({ evalRunId: "eval_fail" }), map),
    ).toBe("failed");
    expect(
      resolveEvalGateState(makeRelease({ evalRunId: "eval_stale" }), map),
    ).toBe("stale");
    expect(
      resolveEvalGateState(
        makeRelease({ evalRunId: "eval_missing", status: "live" }),
        map,
      ),
    ).toBe("passed");
    expect(
      resolveEvalGateState(
        makeRelease({ evalRunId: "eval_missing", status: "draft" }),
        map,
      ),
    ).toBe("not_run");
  });

  it("checks rollback eligibility across statuses", () => {
    const parent = makeRelease({ id: "rel_parent", status: "archived" });
    const liveWithParent = makeRelease({
      id: "rel_live",
      status: "live",
      parentReleaseId: "rel_parent",
    });
    const liveNoParent = makeRelease({
      id: "rel_live_only",
      status: "live",
      parentReleaseId: null,
    });
    const draft = makeRelease({ id: "rel_draft", status: "draft" });

    expect(canRollbackRelease(draft, [draft])).toBe(false);
    expect(canRollbackRelease(liveNoParent, [liveNoParent])).toBe(false);
    expect(canRollbackRelease(liveWithParent, [parent, liveWithParent])).toBe(
      true,
    );
    expect(canRollbackRelease(parent, [parent])).toBe(true);
  });

  it("formats release timestamps and maps status/eval keys", () => {
    expect(formatReleaseTime(null)).toBe("");
    expect(formatReleaseTime("not-a-date")).toBe("not-a-date");
    expect(formatReleaseTime("2026-01-01T00:00:00.000Z")).not.toBe("");
    expect(RELEASE_STATUS_KEY.live).toBe("qa-releases.releases.statuses.live");
    expect(EVAL_GATE_KEY.passed).toBe("qa-releases.releases.evalGate.passed");
  });
});
