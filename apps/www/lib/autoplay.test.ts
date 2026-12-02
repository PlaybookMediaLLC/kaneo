import { describe, expect, it } from "vite-plus/test";
import {
  type AutoplayEvent,
  autoplay,
  initialAutoplay,
  isPlaying,
} from "./autoplay";

const run = (...events: AutoplayEvent[]) =>
  events.reduce(autoplay, initialAutoplay);
const tick: AutoplayEvent = { type: "tick", count: 3 };
const inView: AutoplayEvent = { type: "view", value: true };

describe("autoplay", () => {
  it("waits until the block is in view, then steps and wraps around", () => {
    expect(run(tick).index).toBe(0);
    expect(run(inView, tick, tick).index).toBe(2);
    expect(run(inView, tick, tick, tick).index).toBe(0);
  });

  it("pauses while hovered, focused or hidden, and resumes after", () => {
    for (const type of ["hover", "focus", "hidden"] as const) {
      const paused = run(inView, { type, value: true }, tick);
      expect(paused.index, type).toBe(0);
      expect(
        autoplay(autoplay(paused, { type, value: false }), tick).index,
      ).toBe(1);
    }
  });

  it("never plays with reduced motion, even if turned on mid-visit", () => {
    expect(isPlaying(run(inView, { type: "reduced", value: true }))).toBe(
      false,
    );
    expect(
      run(inView, tick, { type: "reduced", value: true }, tick).index,
    ).toBe(1);
  });

  it("stops for good when a person selects an item or presses stop", () => {
    const selected = run(inView, { type: "select", index: 2 }, tick);
    expect(selected.index).toBe(2);
    expect(isPlaying(selected)).toBe(false);
    expect(
      run(inView, { type: "stop" }, tick, { type: "hover", value: false }, tick)
        .index,
    ).toBe(0);
  });
});
