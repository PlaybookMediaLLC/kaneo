import { describe, expect, it } from "vite-plus/test";
import {
  articleSlashCommands,
  filterSlashCommands,
} from "./article-slash-commands";

describe("article-slash-commands", () => {
  it("includes heading, callout, image, code, and divider commands", () => {
    const ids = articleSlashCommands.map((c) => c.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "heading-2",
        "callout",
        "image",
        "code-block",
        "divider",
      ]),
    );
  });

  it("filters commands by keyword query", () => {
    expect(filterSlashCommands("callout").map((c) => c.id)).toEqual([
      "callout",
    ]);
    expect(filterSlashCommands("hr").map((c) => c.id)).toEqual(["divider"]);
    expect(filterSlashCommands("")).toHaveLength(articleSlashCommands.length);
  });
});
