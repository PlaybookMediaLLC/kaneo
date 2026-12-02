// Shows: the post moves across a roadmap through planned, in progress and done.
// Code: apps/web/src/quills/pages/roadmap
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { surface } from "./surface";

export function LoopRoadmap() {
  const copy = vignette.loop.roadmap;
  return (
    <div className="mx-auto grid max-w-lg grid-cols-3 gap-2">
      {copy.columns.map((column, index) => (
        <div
          key={column}
          className="rounded-xl bg-background/60 p-2 ring-1 ring-foreground/10 dark:bg-ink-900"
        >
          <p className="px-1 pb-2 text-[12px] font-medium text-muted-foreground">
            {column}
          </p>
          <ul className="space-y-1.5">
            {copy.cards[index].map((card) => (
              <li
                key={card}
                className={cn(
                  surface,
                  "px-2.5 py-2 text-[12px] leading-snug font-medium shadow-hairline",
                  card === vignette.loop.post.title &&
                    "ring-2 ring-indigo-500 dark:ring-indigo-400",
                )}
              >
                {card}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
