import { expect, it, vi } from "vite-plus/test";
import { downloadTranscript } from "./download-transcript";

it("downloads UTF-8 Markdown unchanged and releases the object URL even if the browser rejects the click", async () => {
  const content = "# Héllo 世界";
  const create = vi.fn(() => "blob:transcript");
  const revoke = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = create;
      static revokeObjectURL = revoke;
    },
  );
  const link = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {
      throw new Error("blocked");
    });
  try {
    expect(() =>
      downloadTranscript({
        filename: "test.md",
        content,
        mimeType: "text/markdown",
        truncated: false,
      }),
    ).toThrow("blocked");
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "text/markdown",
        size: new TextEncoder().encode(content).byteLength,
      }),
    );
    await vi.waitFor(() =>
      expect(revoke).toHaveBeenCalledWith("blob:transcript"),
    );
  } finally {
    link.mockRestore();
    vi.unstubAllGlobals();
  }
});
