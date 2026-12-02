import { describe, expect, it } from "vite-plus/test";
import {
  buildChangelogUpdate,
  buildPublishState,
} from "./changelog-payload.js";

describe("buildPublishState", () => {
  it("validates publishAt and notify per status", () => {
    expect(buildPublishState("draft", undefined, undefined)).toEqual({
      state: { type: "draft" },
    });
    expect(buildPublishState("draft", "2027-01-01T00:00:00Z", true)).toEqual({
      error: "publishAt cannot be set when status is 'draft'",
    });
    expect(buildPublishState("scheduled", undefined, undefined)).toEqual({
      error: "publishAt is required when status is 'scheduled'",
    });
    expect(buildPublishState("published", undefined, undefined)).toEqual({
      error:
        "notify (true or false) is required when publishing a changelog entry",
    });
    expect(buildPublishState("published", undefined, false)).toEqual({
      state: { type: "published" },
    });
  });
});

describe("buildChangelogUpdate", () => {
  it("keeps only provided fields, in a stable order, including null", () => {
    const built = buildChangelogUpdate({
      segmentIds: [],
      title: "T",
      status: "scheduled",
      publishAt: "2027-01-01T00:00:00Z",
      displayDate: null,
      notify: undefined,
    });
    expect(built).toEqual({
      payload: {
        title: "T",
        publishState: { type: "scheduled", publishAt: "2027-01-01T00:00:00Z" },
        displayDate: null,
        segmentIds: [],
      },
    });
    expect(Object.keys("payload" in built ? built.payload : {})).toEqual([
      "title",
      "publishState",
      "displayDate",
      "segmentIds",
    ]);
  });

  it("returns the first validation error", () => {
    expect(buildChangelogUpdate({})).toEqual({
      error: "Provide at least one field to update",
    });
    expect(buildChangelogUpdate({ publishAt: "2027-01-01T00:00:00Z" })).toEqual(
      {
        error: "status is required when publishAt is provided",
      },
    );
    expect(buildChangelogUpdate({ status: "published" })).toEqual({
      error:
        "notify (true or false) is required when publishing a changelog entry",
    });
    expect(
      buildChangelogUpdate({
        addLinkedPostIds: ["post_1"],
        removeLinkedPostIds: ["post_1"],
      }),
    ).toEqual({
      error: "addLinkedPostIds and removeLinkedPostIds cannot overlap",
    });
  });
});
