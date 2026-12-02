// Shows: the request is linked to a task on a project board, and the task's status flows back.
// Code: apps/api/src/quills/feedback/post-tasks.ts
import { Link, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { pill, surface } from "./surface";

export function LoopTask() {
  const copy = vignette.loop.task;
  return (
    <div className="mx-auto max-w-sm">
      <div className={cn(surface, "p-5")}>
        <p className="flex items-center justify-between text-[12px] text-muted-foreground">
          {copy.project}
          <span
            className={cn(
              pill,
              "bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30",
            )}
          >
            {copy.status}
          </span>
        </p>
        <p className="mt-2 text-[15px] leading-snug font-semibold">
          {copy.title}
        </p>
        <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-stone-50 px-2.5 py-2 text-[12px] font-medium ring-1 ring-foreground/10 dark:bg-ink-850">
          <Link className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{copy.linked}</span>
        </p>
      </div>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] opacity-80">
        <RefreshCw className="size-3.5" aria-hidden="true" />
        {copy.sync}
      </p>
    </div>
  );
}
