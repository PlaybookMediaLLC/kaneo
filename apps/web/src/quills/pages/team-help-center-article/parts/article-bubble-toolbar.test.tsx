import { createBaseExtensions } from "@kaneo/editor";
import { useEditor } from "@tiptap/react";
import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ArticleBubbleToolbar } from "./article-bubble-toolbar";

function Harness() {
  const editor = useEditor({
    extensions: createBaseExtensions({ placeholder: "Write" }),
    content: "Hello world",
  });
  return editor ? <ArticleBubbleToolbar editor={editor} /> : null;
}

describe("ArticleBubbleToolbar", () => {
  it("mounts without error alongside a TipTap editor", () => {
    const view = renderComponent(<Harness />);
    expect(view.container).toBeTruthy();
  });
});
