import type { ScreenshotSource } from "@/components/landing/home/kit";
import { screenshots } from "@/lib/screenshots";

type Crop = { x: number; y: number; zoom: number };
export type GuideVisual = { shot: ScreenshotSource; crop: Crop };

// The picture on each guide's card and at the top of the guide: a real screen, with sample data,
// of the part of the product the guide is about. Crops start on the app's own column edges
// (inbox: list 0.174, thread 0.389, customer panel 0.814).
// Shot sets `top` as a percentage, which CSS resolves against the box's height, so in these
// 16:10 boxes a crop's y lands at y / 1.6 of the image. `at()` takes the real fraction.
const at = (fraction: number) => fraction * 1.6;
const thread = (top: number): GuideVisual => ({
  shot: screenshots.inbox,
  crop: { x: 0.389, y: at(top), zoom: 2.353 },
});
const focus = (shot: ScreenshotSource): GuideVisual => ({
  shot,
  crop: shot.focus ?? { x: 0, y: 0, zoom: 1 },
});

export const guideVisuals: Record<string, GuideVisual> = {
  // From Alex's first reply: the request link, the internal note and Maya's follow-up.
  "why-customer-requests-get-lost": thread(0.255),
  "turn-support-conversations-into-product-feedback": focus(
    screenshots.assistant,
  ),
  "tell-customers-when-their-request-ships": focus(screenshots.changelog),
  // The whole workspace: inbox, thread and customer panel in one window.
  "how-many-support-tools-do-you-need": {
    shot: screenshots.inbox,
    crop: { x: 0, y: 0, zoom: 1.17 },
  },
  "shared-inbox-for-small-teams": {
    shot: screenshots.inbox,
    crop: { x: 0.174, y: 0, zoom: 1.6 },
  },
  // The AI summary in the customer panel.
  "ai-customer-support-pricing": {
    shot: screenshots.inbox,
    crop: { x: 0.814, y: at(0.53), zoom: 5.5 },
  },
  "how-to-set-up-a-help-center": focus(screenshots.helpCenter),
  "ai-support-agent-on-your-own-docs": {
    shot: screenshots.helpCenter,
    crop: { x: 0.2, y: 0.08, zoom: 1.5 },
  },
  "connect-support-to-engineering": {
    shot: screenshots.board,
    crop: { x: 0.14, y: 0.04, zoom: 2 },
  },
  "support-metrics-for-product-teams": {
    shot: screenshots.feedback,
    crop: { x: 0.205, y: 0.105, zoom: 1.5 },
  },
  "customer-feedback-board": focus(screenshots.feedback),
  "prioritize-feature-requests": {
    shot: screenshots.feedback,
    crop: { x: 0.4, y: 0.105, zoom: 1.92 },
  },
  "public-roadmap": {
    shot: screenshots.feedback,
    crop: { x: 0.205, y: 0.05, zoom: 1.3 },
  },
  "changelog-that-notifies-customers": {
    shot: screenshots.changelog,
    crop: { x: 0.135, y: 0.05, zoom: 1.6 },
  },
  // Alex's reply promising an update when the request ships, and the note that links it.
  "close-the-feedback-loop": thread(0.367),
  // A touch left of the board's focus, so the Tasks tab isn't cut.
  "github-issues-kanban-board": {
    shot: screenshots.board,
    crop: { x: 0.14, y: 0.04, zoom: 2 },
  },
};

export function guideVisual(slug: string): GuideVisual {
  return guideVisuals[slug] ?? focus(screenshots.inbox);
}
