import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { FadeIn } from "@/components/landing/fade-in";
import { cn } from "@/lib/utils";
import { IconTile, type TileIcon } from "./icon-tile";

// Shared building blocks for the marketing pages: a ruled rail, pill section
// badges, and quiet panels that hold vignettes or real product screenshots.
// Grayscale texture lives in components/landing/stage.tsx (MediaPanel).

// Every area shares one neutral surface now (REDESIGN_PLAN.md §3.2 D2). The keys stay so
// call sites keep naming their area.
const surface = {
  dot: "bg-foreground/40",
  activeDot: "group-data-active:bg-indigo-600",
  panel: "bg-stone-50 dark:bg-ink-900",
} as const;
export const tones = {
  blue: surface,
  violet: surface,
  emerald: surface,
  amber: surface,
} as const;

export type Tone = keyof typeof tones;

// Section label: the area's icon tile (or a tone dot) and a word.
export function Badge({
  label,
  tone,
  icon,
}: {
  label: string;
  tone: Tone;
  icon?: TileIcon;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full bg-background py-1 pr-3 text-[13px] font-medium text-foreground shadow-hairline ring-1 ring-foreground/10",
        icon ? "pl-1" : "pl-2.5",
      )}
    >
      {icon ? (
        <IconTile icon={icon} tone={tone} size="xs" className="rounded-full" />
      ) : (
        <span
          aria-hidden="true"
          className={cn("size-1.5 rounded-full", tones[tone].dot)}
        />
      )}
      {label}
    </span>
  );
}

export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  tone,
  icon,
  aside,
  className,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  tone: Tone;
  icon?: TileIcon;
  /** Shown to the right of the heading from md up, such as a small vignette. */
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <FadeIn
      className={cn(
        "flex flex-col gap-10 px-6 pt-16 pb-12 md:flex-row md:items-end md:justify-between md:px-10 md:pt-20",
        className,
      )}
    >
      <div>
        <Badge label={eyebrow} tone={tone} icon={icon} />
        <h2
          id={id}
          className="mt-5 max-w-3xl text-balance text-display-sm md:text-display-md"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-3 max-w-xl text-pretty text-[17px] leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {aside && <div className="hidden shrink-0 md:block">{aside}</div>}
    </FadeIn>
  );
}

// A quiet box holding a screenshot or product card.
export function Panel({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden p-6 md:p-10",
        tones[tone].panel,
        className,
      )}
    >
      <div className="relative w-full min-w-0">{children}</div>
    </div>
  );
}

export type ScreenshotSource = {
  src: string;
  /** The same screen in the dark theme, shown when the site is dark. */
  dark?: string;
  width: number;
  height: number;
  alt: string;
  /** Legible region for small screens: top-left corner as fractions, and zoom. */
  focus?: { x: number; y: number; zoom: number };
};

// A real product screenshot. `crop` zooms into one part: x/y are the top-left
// corner as fractions of the image, zoom is how many times larger it is drawn.
export function Shot({
  shot,
  crop,
  ratio = "aspect-[4/3]",
  priority,
  className,
}: {
  shot: ScreenshotSource;
  crop?: { x: number; y: number; zoom: number };
  /** Tailwind aspect classes for a cropped shot, e.g. "aspect-[4/3] md:aspect-square". */
  ratio?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <figure
      className={cn(
        "relative overflow-hidden rounded-xl bg-stone-100 ring-1 ring-foreground/10 shadow-float dark:bg-ink-850",
        crop && ratio,
        className,
      )}
    >
      {(shot.dark ? [shot.src, shot.dark] : [shot.src]).map((src, i) => (
        <Image
          key={src}
          src={src}
          alt={i ? "" : shot.alt}
          width={shot.width}
          height={shot.height}
          // The site is dark by default, so only the dark screen is fetched early.
          priority={priority && (!shot.dark || i === 1)}
          sizes="(max-width: 768px) 100vw, 1100px"
          className={cn(
            crop ? "absolute max-w-none" : "block h-auto w-full",
            shot.dark && (i ? "hidden dark:block" : "dark:hidden"),
          )}
          style={
            crop
              ? {
                  width: `${crop.zoom * 100}%`,
                  left: `${-crop.x * crop.zoom * 100}%`,
                  top: `${-crop.y * crop.zoom * (shot.height / shot.width) * 100}%`,
                }
              : undefined
          }
        />
      ))}
    </figure>
  );
}

// Full screen from md up; below that the whole UI would be unreadably small, so
// it shows the screenshot's focus region instead.
export function ResponsiveShot({
  shot,
  crop,
  ratio,
  priority,
  className,
}: {
  shot: ScreenshotSource;
  /** Desktop framing; omit to show the whole screen. */
  crop?: { x: number; y: number; zoom: number };
  ratio?: string;
  priority?: boolean;
  className?: string;
}) {
  const desktop = (
    <Shot
      shot={shot}
      crop={crop}
      ratio={ratio}
      priority={priority}
      className={cn(shot.focus && "hidden md:block", className)}
    />
  );
  if (!shot.focus) return desktop;
  return (
    <>
      <Shot
        shot={shot}
        crop={shot.focus}
        className={cn("md:hidden", className)}
      />
      {desktop}
    </>
  );
}

export function CardRow({
  cards,
  tone = "blue",
}: {
  cards: {
    label: string;
    title: string;
    body: string;
    visual?: ReactNode;
    icon?: LucideIcon;
  }[];
  tone?: Tone;
}) {
  return (
    <ul className="grid gap-px border-t bg-border md:grid-cols-3">
      {cards.map((card) => (
        <li key={card.title} className="bg-background px-6 py-8 md:px-8">
          {card.visual && (
            <div
              aria-hidden="true"
              className={cn(
                "relative -mx-2 mb-7 flex h-52 items-center overflow-hidden rounded-xl p-4 ring-1 ring-foreground/5",
                tones[tone].panel,
              )}
            >
              <div className="relative w-full min-w-0">{card.visual}</div>
            </div>
          )}
          <p className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground">
            {card.icon ? (
              <IconTile icon={card.icon} tone={tone} size="xs" />
            ) : (
              <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full", tones[tone].dot)}
              />
            )}
            {card.label}
          </p>
          <h3 className="mt-4 text-lg font-medium leading-snug tracking-[-0.015em]">
            {card.title}
          </h3>
          <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
            {card.body}
          </p>
        </li>
      ))}
    </ul>
  );
}

// A hairline between sections.
export function Divider() {
  return <hr className="border-t" />;
}
