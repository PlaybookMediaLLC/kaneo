import { Shot, type ScreenshotSource } from "@/components/landing/home/kit";

export type ScreenPin = { x: number; y: number; text: string };

// A whole real screen with numbered markers on the parts that matter, and a legend under it.
// Markers sit just left of their point (x and y are fractions of the screenshot), so they never
// cover the text they point at.
export function AnnotatedScreen({
  shot,
  pins,
  priority,
}: {
  shot: ScreenshotSource;
  pins: ScreenPin[];
  priority?: boolean;
}) {
  return (
    <figure>
      <div className="relative overflow-hidden rounded-lg border border-black/10 shadow-[0_40px_100px_-30px_rgb(0_0_0/0.55)] dark:border-white/10">
        <Shot
          shot={shot}
          priority={priority}
          className="rounded-none shadow-none ring-0"
        />
        <ol aria-hidden="true">
          {pins.map((pin, index) => (
            <li
              key={pin.text}
              style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }}
              className="absolute grid size-5 -translate-x-[calc(100%+3px)] -translate-y-1/2 place-items-center rounded-full bg-foreground text-[11px] font-medium text-background tabular-nums shadow-[0_0_0_3px_color-mix(in_oklab,var(--background)_55%,transparent)] md:size-6 md:text-[12px]"
            >
              {index + 1}
            </li>
          ))}
        </ol>
      </div>
      <figcaption>
        <ol className="mt-8 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {pins.map((pin, index) => (
            <li key={pin.text} className="flex gap-4 border-t py-4">
              <span className="grid size-6 shrink-0 place-items-center rounded-full border text-[12px] tabular-nums">
                {index + 1}
              </span>
              <span className="text-[15px] leading-relaxed text-muted-foreground">
                {pin.text}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-[13px] text-muted-foreground">Sample data.</p>
      </figcaption>
    </figure>
  );
}
