import { describe, expect, it } from "vite-plus/test";
import { describeRouteContract } from "@/quills/test/contracts";
import { Route } from "./index";

describeRouteContract(Route);

describe("help-center route search validation", () => {
  it("accepts deleted string and boolean params for Trash navigation", () => {
    const schema = Route.options.validateSearch as {
      parse: (v: unknown) => Record<string, unknown>;
    };
    expect(schema.parse({ deleted: "true" })).toEqual({ deleted: true });
    expect(schema.parse({ deleted: false, tab: "redirects" })).toEqual({
      deleted: false,
      tab: "redirects",
    });
  });
});
