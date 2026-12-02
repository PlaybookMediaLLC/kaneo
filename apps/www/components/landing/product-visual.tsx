import { ResponsiveShot } from "@/components/landing/home/kit";
import type { Visual } from "@/lib/features";
import { screenshots } from "@/lib/screenshots";

// Each page frames the panel it is about, cut along the app's own column edges, so the text
// reads at 12px or more on a laptop instead of the whole screen at 9px.
export const productShots = {
  inbox: { shot: screenshots.inbox, crop: screenshots.inbox.focus },
  // Autopilot's list fills the top half of the screen, so frame it closer.
  assistant: {
    shot: screenshots.assistant,
    crop: { x: 0.205, y: 0, zoom: 2 },
  },
  help: { shot: screenshots.helpCenter, crop: { x: 0.135, y: 0, zoom: 1.42 } },
  roadmap: { shot: screenshots.feedback, crop: { x: 0.2, y: 0, zoom: 1.25 } },
  status: { shot: screenshots.status, crop: { x: 0.15, y: 0, zoom: 1.4 } },
  changelog: {
    shot: screenshots.changelog,
    crop: { x: 0.135, y: 0.05, zoom: 1.41 },
  },
  projects: { shot: screenshots.board, crop: { x: 0.16, y: 0.03, zoom: 1.5 } },
} satisfies Record<Visual, unknown>;

// The real product screen for a feature page.
export function ProductVisual({ visual }: { visual: Visual }) {
  const { shot, crop } = productShots[visual];
  return (
    <ResponsiveShot shot={shot} crop={crop} ratio="aspect-[16/10]" priority />
  );
}
