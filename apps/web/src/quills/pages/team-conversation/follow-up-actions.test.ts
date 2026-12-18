import { expect, it } from "vite-plus/test";
import { followUpInput, followUpView } from "./follow-up-actions";

it("preserves list and scalar attributes across preset and request shapes", () => {
  for (const value of [["a,b", "c"], false, 0, null, "Basic"]) {
    const input = { type: "set_attribute" as const, key: "plan", value };
    expect(followUpInput(followUpView(input))).toEqual(input);
  }
});
