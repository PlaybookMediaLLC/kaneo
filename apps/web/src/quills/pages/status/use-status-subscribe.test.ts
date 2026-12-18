import { describe, expect, it } from "vite-plus/test";
import {
  buildSubscriptionPayload,
  toggleSubscriptionId,
} from "./use-status-subscribe";

describe("use-status-subscribe helpers", () => {
  it("adds and removes component IDs without duplicates", () => {
    expect(toggleSubscriptionId(["c1"], "c2", true)).toEqual(["c1", "c2"]);
    expect(toggleSubscriptionId(["c1", "c2"], "c2", true)).toEqual([
      "c1",
      "c2",
    ]);
    expect(toggleSubscriptionId(["c1", "c2"], "c1", false)).toEqual(["c2"]);
  });

  it("builds page and components subscription payloads", () => {
    expect(buildSubscriptionPayload("page", ["c1"])).toEqual({ scope: "page" });
    expect(buildSubscriptionPayload("components", ["c1", "c2"])).toEqual({
      scope: "components",
      componentIds: ["c1", "c2"],
    });
  });
});
