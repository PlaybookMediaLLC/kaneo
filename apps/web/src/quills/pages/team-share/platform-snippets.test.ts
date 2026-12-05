import { describe, expect, it } from "vite-plus/test";
import { platformEmbedSnippets } from "./platform-snippets";

describe("platformEmbedSnippets", () => {
  it("generates copy-pasteable support agent snippets for all major platforms", () => {
    const platforms = platformEmbedSnippets("https://kaneo.test/api/", "acme");
    const ids = platforms.map((p) => p.id);
    expect(ids).toEqual([
      "nextjs",
      "vite",
      "react",
      "tauri",
      "swift",
      "vue",
      "svelte",
      "element",
    ]);

    const next = platforms.find((p) => p.id === "nextjs")!;
    expect(next.steps[0]!.code).toContain("createQuillsTokenRoute");
    expect(next.steps[1]!.code).toContain("QuillsNextSupport");
    expect(next.steps[2]!.code).toContain("createQuillsProxyRewrite");

    const tauri = platforms.find((p) => p.id === "tauri")!;
    expect(tauri.steps[0]!.code).toContain("attachTauriBridge");
    expect(tauri.steps[1]!.code).toContain(
      "frame-src 'self' https://kaneo.test",
    );

    const swift = platforms.find((p) => p.id === "swift")!;
    expect(swift.steps[0]!.code).toContain(".quillsSupportSheet");
    expect(swift.steps[0]!.code).toContain("mode: .support");
  });
});
