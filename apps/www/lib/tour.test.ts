import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { home } from "./home";

// The transcript under the tour video must say what its captions say.
describe("tour", () => {
  it("lists the same lines as the captions track", () => {
    const vtt = readFileSync(
      new URL("../public/videos/tour.vtt", import.meta.url),
      "utf8",
    );
    const captions = vtt
      .split("\n\n")
      .slice(1)
      .map((cue) => cue.split("\n")[1]);
    expect(captions).toEqual(home.tour.steps);
  });
});
