// Shows: duplicate detection pairs two requests, and merging keeps every vote on one.
// Code: apps/web/src/quills/pages/team-duplicates
import { ChevronUp, GitMerge } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { fakeButton, surface } from "./surface";

export function DuplicatePair() {
  const copy = vignette.duplicate;
  return (
    <div className={cn(surface, "p-3.5")}>
      <p className="flex items-center gap-1.5 text-[12px] font-medium text-amber-800 dark:text-amber-300">
        <GitMerge className="size-3 shrink-0" aria-hidden="true" />
        <span className="truncate">{copy.label}</span>
      </p>
      <ul className="mt-3 space-y-2">
        {[copy.source, copy.target].map((post) => (
          <li
            key={post.title}
            className={cn(
              "flex items-center gap-2.5",
              post === copy.source && "text-muted-foreground",
            )}
          >
            <span className="flex w-9 shrink-0 flex-col items-center rounded-md py-0.5 text-[12px] font-semibold tabular-nums ring-1 ring-foreground/10">
              <ChevronUp className="size-3" aria-hidden="true" />
              {post.votes}
            </span>
            <span className="truncate text-[13px] font-medium">
              {post.title}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex justify-end">
        <span className={cn(fakeButton, "bg-primary text-primary-foreground")}>
          {copy.action}
        </span>
      </p>
    </div>
  );
}
