import { expect, it } from "vite-plus/test";
import { keys, columns } from "./feedback-columns";
it("defaults to board, weekly votes, status and submission date while keeping owner optional", () => {
  expect(keys.slice(0, 4)).toEqual([
    "boardName",
    "votesLast7d",
    "statusName",
    "at",
  ]);
  expect(keys.slice(4)).toContain("ownerName");
  expect(new Set(Object.values(columns)).size).toBe(keys.length);
});
