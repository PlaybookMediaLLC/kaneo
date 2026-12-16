import { expect, it } from "vite-plus/test";
import { keyedItems } from "./keyed-items";
it("keeps duplicate actions distinct when an unrelated action is inserted", () => {
  const action = { type: "close" };
  const keys = keyedItems([action, action]).map((row) => row.key);
  expect(new Set(keys).size).toBe(2);
  expect(
    keyedItems([{ type: "reopen" }, action, action])
      .slice(1)
      .map((row) => row.key),
  ).toEqual(keys);
});
