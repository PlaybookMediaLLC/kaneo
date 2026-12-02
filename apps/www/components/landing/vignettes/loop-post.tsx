// Shows: the request becomes a feedback post where duplicates merge and votes add up.
// Code: apps/web/src/quills/pages/post
import { ChevronUp, GitMerge } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { Initials } from "./initials";
import { pill, surface } from "./surface";

export function LoopPost() {
  const copy = vignette.loop.post;
  return (
    <div className={cn(surface, "mx-auto flex max-w-sm gap-4 p-5")}>
      <span className="flex h-fit w-12 shrink-0 flex-col items-center rounded-lg bg-indigo-50 py-1.5 text-[15px] font-semibold tabular-nums text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30">
        <ChevronUp className="size-4" aria-hidden="true" />
        {copy.votes}
      </span>
      <div className="min-w-0">
        <span
          className={cn(
            pill,
            "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
          )}
        >
          {copy.board}
        </span>
        <p className="mt-2 text-[15px] leading-snug font-semibold">
          {copy.title}
        </p>
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <GitMerge className="size-3.5" aria-hidden="true" />
          {copy.merged}
        </p>
        <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <Initials
            initials={vignette.maya.initials}
            className="size-5 text-[12px]"
          />
          {copy.voted}
        </p>
      </div>
    </div>
  );
}
