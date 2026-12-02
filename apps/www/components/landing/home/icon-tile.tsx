import type { LucideIcon } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { cn } from "@/lib/utils";

// Lucide glyphs, or a local SVG mark such as the GitHub icon.
export type TileIcon = LucideIcon | ComponentType<SVGProps<SVGSVGElement>>;

export type TileTone =
  | "blue"
  | "violet"
  | "emerald"
  | "amber"
  | "graphite"
  | "muted";

// One style for every tile: a graphite glyph on a paper tile. Colour is kept for meaning
// (green resolved, amber pending, red error), so tones no longer change the tile; callers
// that mark an active item add their own indigo classes. `tone` stays for call sites.
const neutral =
  "from-paper-50 to-stone-100 text-graphite-900/80 ring-1 ring-foreground/10 dark:from-graphite-800 dark:to-graphite-800 dark:text-paper-50/80";
const tones: Record<TileTone, string> = {
  blue: neutral,
  violet: neutral,
  emerald: neutral,
  amber: neutral,
  graphite: neutral,
  muted: neutral,
};

const sizes = {
  xs: "size-[18px] rounded-[5px] [&_svg]:size-[11px]",
  sm: "size-6 rounded-md [&_svg]:size-3.5",
  md: "size-8 rounded-lg [&_svg]:size-4",
  lg: "size-11 rounded-xl [&_svg]:size-5",
};

// The site's icon mark: a glyph on a small tinted tile. The stroke is heavier than the
// global 1.75 so glyphs stay crisp at 11 to 20px.
export function IconTile({
  icon: Icon,
  tone,
  size = "sm",
  className,
}: {
  icon: TileIcon;
  tone: TileTone;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid shrink-0 place-items-center bg-linear-to-b shadow-[0_1px_2px_rgb(28_32_36/0.08)] [&_svg]:stroke-[2]",
        tones[tone],
        sizes[size],
        className,
      )}
    >
      <Icon />
    </span>
  );
}
