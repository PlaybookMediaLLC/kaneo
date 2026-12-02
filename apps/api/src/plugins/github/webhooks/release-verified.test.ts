import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("../services/task-service", () => ({
  findAllIntegrationsByRepo: vi.fn(async () => []),
}));

import { findAllIntegrationsByRepo } from "../services/task-service";
import {
  clampText,
  handleDeploymentStatus,
  handleReleasePublished,
  handleTagPush,
  isPrereleaseTag,
  isValidCommitSha,
  isZeroSha,
} from "./release-verified";

const repo = {
  id: 42,
  owner: { login: "acme" },
  name: "app",
};

describe("GitHub release webhook filters (DB-free)", () => {
  it("detects prerelease tags and leaves stable tags alone", () => {
    for (const tag of [
      "v1.0.0-alpha.1",
      "v2.1.0-beta",
      "v2.1.0-rc.2",
      "2026.11-canary.4",
      "v3.0.0-next.0",
      "v1.2.3-dev1",
      "v1.2.3-preview.2",
    ]) {
      expect(isPrereleaseTag(tag)).toBe(true);
    }
    for (const tag of [
      "v1.0.0",
      "2026.11.30",
      "v2.4.0-hotfix.1",
      "release-42",
    ]) {
      expect(isPrereleaseTag(tag)).toBe(false);
    }
  });

  it("validates commit SHAs and detects zero SHAs", () => {
    const sha40 = "a".repeat(40);
    const sha64 = "0123456789abcdef".repeat(4);
    expect(isValidCommitSha(sha40)).toBe(true);
    expect(isValidCommitSha(sha64)).toBe(true);
    expect(isValidCommitSha("main")).toBe(false);
    expect(isValidCommitSha("abc1234")).toBe(false);
    expect(isValidCommitSha(null)).toBe(false);
    expect(isZeroSha("0".repeat(40))).toBe(true);
    expect(isZeroSha(sha40)).toBe(false);
    expect(clampText("abcdef", 4)).toBe("abcd");
  });

  it("short-circuits deleted, zero-SHA, and prerelease tag pushes before querying integrations", async () => {
    const spy = vi.mocked(findAllIntegrationsByRepo);
    spy.mockClear();

    await handleTagPush({
      repository: repo,
      ref: "refs/tags/v1.0.0",
      deleted: true,
      after: "a".repeat(40),
    });
    await handleTagPush({
      repository: repo,
      ref: "refs/tags/v1.0.0",
      after: "0".repeat(40),
    });
    await handleTagPush({
      repository: repo,
      ref: "refs/tags/v1.0.0-rc.1",
      after: "a".repeat(40),
    });
    await handleTagPush({
      repository: repo,
      ref: "refs/heads/main",
      after: "a".repeat(40),
    });
    await handleReleasePublished({
      repository: repo,
      action: "published",
      release: { tag_name: "v1.0.0", draft: true },
    });
    await handleReleasePublished({
      repository: repo,
      action: "published",
      release: { tag_name: "v1.0.0-beta.1", prerelease: true },
    });
    await handleDeploymentStatus({
      repository: repo,
      deployment_status: { state: "success", environment: "staging" },
      deployment: { sha: "a".repeat(40), ref: "main", environment: "staging" },
    });
    await handleDeploymentStatus({
      repository: repo,
      deployment_status: { state: "success", environment: "production" },
      deployment: { sha: "not-a-sha", ref: "main", environment: "production" },
    });

    expect(spy).not.toHaveBeenCalled();
  });
});
