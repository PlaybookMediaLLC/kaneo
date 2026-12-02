import { describe, expect, it } from "vite-plus/test";
import { guideList } from "./index";
import { guideVisuals } from "./visuals";

// Every guide card and article opens with a picture of the product it covers.
describe("guide visuals", () => {
  it("gives every guide its own screen", () => {
    const missing = guideList
      .map((guide) => guide.slug)
      .filter((slug) => !guideVisuals[slug]);
    expect(missing).toEqual([]);
  });

  it("keeps every crop inside its screenshot", () => {
    // Cards and article pictures are 16:10: the visible height is the visible width times the
    // screenshot's aspect over 1.6, and Shot's percentage `top` puts the top edge at y / 1.6.
    for (const [slug, { shot, crop }] of Object.entries(guideVisuals)) {
      const height = (1 / crop.zoom) * (shot.width / shot.height / 1.6);
      expect(crop.x + 1 / crop.zoom, slug).toBeLessThanOrEqual(1.001);
      expect(crop.y / 1.6 + height, slug).toBeLessThanOrEqual(1.001);
      expect(crop.zoom, slug).toBeGreaterThanOrEqual(1);
    }
  });
});
