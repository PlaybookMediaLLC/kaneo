// Shows: a changelog entry that notifies subscribers, and email for everyone following the shipped request.
// Code: apps/web/src/quills/pages/team-changelog-entry
import { Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { pill, surface } from "./surface";

export function LoopChangelog() {
  const copy = vignette.loop.changelog;
  return (
    <div className={cn(surface, "mx-auto max-w-sm p-5")}>
      <span
        className={cn(
          pill,
          "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
        )}
      >
        {copy.category}
      </span>
      <p className="mt-2 text-[15px] leading-snug font-semibold">
        {copy.title}
      </p>
      <p className="mt-4 flex items-center justify-between border-t pt-3 text-[13px] font-medium">
        {copy.notify}
        {/* A switch drawn in its on state; it is a picture, not a control. */}
        <span
          aria-hidden="true"
          className="relative h-5 w-9 rounded-full bg-primary"
        >
          <span className="absolute top-0.5 right-0.5 size-4 rounded-full bg-primary-foreground" />
        </span>
      </p>
      <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <Mail className="size-3.5" aria-hidden="true" />
        {copy.followers}
      </p>
    </div>
  );
}
