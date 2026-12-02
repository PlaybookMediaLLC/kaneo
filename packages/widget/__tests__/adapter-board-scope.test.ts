import { describe, expect, it } from "vite-plus/test";
import {
  matchesBoardRef,
  scopeBoards,
  submitTarget,
} from "../src/adapter/board-scope";
import type { WidgetBoard } from "../src/adapter/load";

const board = (id: string, slug: string, canSubmit = true): WidgetBoard => ({
  id,
  slug,
  name: slug,
  canSubmit,
  fields: [],
});

describe("board scope helpers", () => {
  const a = board("b_a", "Ideas");
  const b = board("b_b", "bugs", false);
  const c = board("b_c", "other");

  it("matches a board by ID or case-insensitive slug", () => {
    expect(matchesBoardRef(a, "b_a")).toBe(true);
    expect(matchesBoardRef(a, "ideas")).toBe(true);
    expect(matchesBoardRef(a, "b_b")).toBe(false);
  });

  it("keeps every board without a scope and only scoped ones with it", () => {
    expect(scopeBoards([a, b, c])).toEqual([a, b, c]);
    expect(scopeBoards([a, b, c], [])).toEqual([a, b, c]);
    expect(scopeBoards([a, b, c], ["IDEAS", "b_c"])).toEqual([a, c]);
  });

  it("targets the init board when it takes posts, else the first that does", () => {
    expect(submitTarget([a, b, c], "b_c").target).toBe(c);
    expect(submitTarget([b, c, a], "b_b").target).toBe(c);
    expect(submitTarget([b], undefined)).toEqual({
      target: undefined,
      feedbackFields: [],
      canSubmitInScope: true,
    });
    expect(submitTarget([b], undefined, ["b_b"]).canSubmitInScope).toBe(false);
    expect(submitTarget([a], undefined, ["b_a"]).canSubmitInScope).toBe(true);
  });
});
