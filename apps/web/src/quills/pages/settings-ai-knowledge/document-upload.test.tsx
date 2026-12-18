import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook, teamElement } from "../../test/render";
import { useDocumentUpload } from "./document-upload";
it("rejects invalid files before requesting any upload or saving content", async () => {
  const api = mockApi();
  const { result } = renderQuillsHook(() => useDocumentUpload(), {
    wrapper: ({ children }) => teamElement(<>{children}</>),
  });
  const binary = new File(["binary"], "demo.md");
  Object.defineProperty(binary, "text", { value: async () => "text\0suffix" });
  const huge = new File(["pdf"], "test.pdf");
  Object.defineProperty(huge, "size", { value: 10 * 1024 * 1024 + 1 });
  for (const file of [
    binary,
    huge,
    new File(["bad"], "book.zip"),
    new File([], "empty.txt"),
  ])
    expect(await result.current(file, "Guide")).toBe(false);
  expect(api.calls()).toHaveLength(0);
});
