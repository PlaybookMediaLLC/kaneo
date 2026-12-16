import { expect, it } from "vite-plus/test";
import { pastedScreenshots } from "./pasted-screenshots";

it("keeps image names, names pasted PNGs and excludes SVG and non-images", () => {
  const named = new File(["a"], "receipt.jpg", { type: "image/jpeg" });
  const clipboard = [
    named,
    new File(["b"], "image.png", { type: "image/png" }),
    new File(["c"], "unsafe.svg", { type: "image/svg+xml" }),
    new File(["d"], "note.txt", { type: "text/plain" }),
  ].map((file) => ({ kind: "file", type: file.type, getAsFile: () => file }));
  const images = pastedScreenshots(clipboard);
  expect(images).toHaveLength(2);
  expect(images[0]).toBe(named);
  expect(images[1]?.name).toMatch(/^screenshot-\d+-1\.png$/);
  expect(images[1]?.type).toBe("image/png");
});
