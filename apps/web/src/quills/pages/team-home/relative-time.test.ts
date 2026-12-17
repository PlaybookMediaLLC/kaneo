import { expect, it } from "vite-plus/test";
import { relativeTime } from "./relative-time";
it("uses the clock supplied by the page at minute, hour and day boundaries", () => {
  const at = "2026-12-01T00:00:00Z",
    now = Date.parse(at);
  expect(relativeTime(at, "en-US", now + 60000)).toBe("1 min. ago");
  expect(relativeTime(at, "en-US", now + 3600000)).toBe("1 hr. ago");
  expect(relativeTime(at, "en-US", now + 86400000)).toBe("yesterday");
});
