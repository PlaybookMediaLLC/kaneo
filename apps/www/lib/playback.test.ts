import { describe, expect, it } from "vite-plus/test";
import { home } from "./home";
import { playbackTimeline } from "./playback";

describe("playbackTimeline", () => {
  it("spaces lines by the gap and adds typing before replies only", () => {
    const timeline = playbackTimeline(
      [{ from: "customer" }, { from: "assistant" }, { from: "system" }],
      { gap: 1000, typing: 500 },
    );
    expect(timeline).toEqual([
      { typingFrom: null, showAt: 0 },
      { typingFrom: 1000, showAt: 1500 },
      { typingFrom: null, showAt: 2500 },
    ]);
  });

  it("only moves forward for every homepage script", () => {
    for (const tab of home.useCases.tabs) {
      const times = playbackTimeline(tab.script).map((step) => step.showAt);
      expect(times).toEqual([...times].sort((a, b) => a - b));
    }
  });
});
