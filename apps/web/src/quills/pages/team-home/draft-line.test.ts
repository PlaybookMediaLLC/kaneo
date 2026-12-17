import { expect, it } from "vite-plus/test";
import { draftLine, makeDraft } from "./draft-line";
it("keeps Markdown images, HTML and additional list entries out of the draft", () => {
  expect(draftLine("![a](https://x)\n- <img>")).toBe(
    String.raw`- \!\[a\]\(https\:\/\/x\) \- \<img\>`,
  );
});

it("links only selected changes and never publishes them", () => {
  const chosen = { alpha: "First", beta: "Second" };
  expect(makeDraft(chosen, "key", "Highlights")).toEqual({
    title: "Highlights",
    content: "- First\n- Second",
    idempotencyKey: "key",
    linkedPostIds: ["alpha", "beta"],
    publishState: { type: "draft" },
  });
  expect(makeDraft({ alpha: "First" }, "key", "Highlights").title).toBe(
    "First",
  );
  expect(makeDraft({ alpha: "a".repeat(201) }, "key", "Highlights").title).toBe(
    "Highlights",
  );
});
