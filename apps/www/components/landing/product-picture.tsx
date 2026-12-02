import { Fragment, type ReactNode } from "react";
import { Shot } from "@/components/landing/home/kit";
import { vignettes } from "@/components/landing/vignettes/registry";
import type { SectionVisual } from "@/lib/features";
import { screenshots } from "@/lib/screenshots";

// Prose may mark a key term as **term**; it is set in the foreground color, as Polar does.
export function Emphasis({ text }: { text: string }) {
  return (
    <>
      {text.split(/\*\*(.+?)\*\*/g).map((part, index) =>
        index % 2 ? (
          // eslint-disable-next-line react/no-array-index-key -- parts of one fixed sentence.
          <span key={index} className="text-foreground">
            {part}
          </span>
        ) : (
          // eslint-disable-next-line react/no-array-index-key -- parts of one fixed sentence.
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}

// The selector's picture: a plain panel, a vignette centered in it or a real screenshot whose
// frame starts inside the panel and runs off its right and bottom edges.
export function Picture({ visual }: { visual: SectionVisual }): ReactNode {
  if ("vignette" in visual) {
    return (
      <div className="flex min-h-[420px] items-center justify-center overflow-hidden rounded-md bg-card px-6 py-12 md:min-h-[480px] md:px-12">
        {/* zoom, not transform, so the vignette's own layout and callouts scale with it. */}
        <div className="w-full lg:[zoom:1.12]">
          {vignettes[visual.vignette]}
        </div>
      </div>
    );
  }
  const shot = screenshots[visual.shot];
  return (
    <div className="relative h-[420px] overflow-hidden rounded-md bg-card md:h-[480px]">
      <div className="absolute top-10 left-8 w-[150%] md:top-12 md:left-12 lg:w-[135%]">
        <Shot
          shot={shot}
          crop={visual.crop ?? shot.focus}
          ratio="aspect-[16/10]"
          className="rounded-none rounded-tl-md shadow-[0_30px_70px_-25px_rgb(0_0_0/0.7)] ring-1 ring-foreground/10"
        />
      </div>
    </div>
  );
}
