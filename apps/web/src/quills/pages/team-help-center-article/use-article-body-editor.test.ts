import { describe, expect, it } from "vite-plus/test";
import { detectEditorTrigger } from "./use-article-body-editor";

describe("detectEditorTrigger", () => {
  it("detects slash block trigger with range", () => {
    expect(detectEditorTrigger("hello /head", 11)).toEqual({
      kind: "slash",
      query: "head",
      range: { from: 6, to: 11 },
    });
  });

  it("detects @ article mention trigger and ignores mid-word tokens", () => {
    expect(detectEditorTrigger("see @bill", 9)).toEqual({
      kind: "mention",
      query: "bill",
      range: { from: 4, to: 9 },
    });
    expect(detectEditorTrigger("user@example.com", 16)).toBeNull();
  });
});
