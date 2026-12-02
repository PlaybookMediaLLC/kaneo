import type { ScreenshotSource } from "@/components/landing/home/kit";

type Focus = NonNullable<ScreenshotSource["focus"]>;

// Real product screenshots with fictional data, never mock-ups.
// Projects: scripts/ui-review-bot/product-screenshots.mjs (1728x1000 @2x).
// Support screens: scripts/ui-review-bot/quills-screenshots.mjs (1440x900 @2x).
// `focus` frames one whole panel of the UI, cut along the app's own column edges,
// so crops never slice through a toolbar or a line of text (see ResponsiveShot).
const projects = (
  file: string,
  alt: string,
  focus: Focus,
): ScreenshotSource => ({
  src: `/images/product/${file.replace(".png", ".webp")}`,
  dark: `/images/product/${file.replace("-light.png", "-dark.webp")}`,
  width: 3456,
  height: 2000,
  alt,
  focus,
});

const support = (
  file: string,
  alt: string,
  focus: Focus,
  width = 2880,
): ScreenshotSource => ({
  src: `/images/product/support/${file.replace(".png", ".webp")}`,
  dark: `/images/product/support/${file.replace(".png", "-dark.webp")}`,
  width,
  height: 1800,
  alt,
  focus,
});

export const screenshots = {
  board: projects(
    "board-light.png",
    "Project board with tasks grouped by status",
    { x: 0.16, y: 0.04, zoom: 2 },
  ),
  list: projects("list-light.png", "Project tasks in list view", {
    x: 0.16,
    y: 0.04,
    zoom: 2,
  }),
  // Captured 1680px wide so the whole thread, first message to composer, fits and the
  // customer panel's AI summary wraps. Focus: the thread and customer panel columns.
  inbox: support(
    "inbox.png",
    "Support inbox with a customer conversation open",
    { x: 0.389, y: 0, zoom: 1.649 },
    3360,
  ),
  assistant: support(
    "assistant.png",
    "Autopilot listing feature requests it found in support conversations",
    { x: 0.205, y: 0.01, zoom: 2.17 },
  ),
  helpCenter: support(
    "help-center.png",
    "Public help center with searchable article collections",
    { x: 0.33, y: 0.08, zoom: 1.92 },
  ),
  feedback: support(
    "feedback.png",
    "Feedback roadmap with posts in planned, in progress and done",
    { x: 0.205, y: 0.105, zoom: 1.92 },
  ),
  status: support(
    "status.png",
    "Public status page showing every component operational",
    { x: 0.225, y: 0.105, zoom: 1.85 },
  ),
  changelog: support(
    "changelog.png",
    "Changelog with published product updates",
    { x: 0.135, y: 0.1, zoom: 1.41 },
  ),
};
