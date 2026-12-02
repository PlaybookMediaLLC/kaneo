// Shows: Autopilot finds a request in a support conversation and offers a vote on the matching post.
// Code: apps/web/src/quills/pages/team-autopilot
import { Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { fakeButton, surface } from "./surface";

export function AutopilotSignal() {
  const copy = vignette.signal;
  return (
    <div className={cn(surface, "p-3.5")}>
      <p className="text-[12px] font-medium text-muted-foreground">
        {copy.from}
      </p>
      <p className="mt-1 text-[13px] leading-snug">“{copy.quote}”</p>
      <p className="mt-2.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <Lightbulb className="size-3 shrink-0" aria-hidden="true" />
        <span className="truncate">{copy.match}</span>
      </p>
      <p className="mt-3 flex flex-wrap gap-1.5">
        <span className={cn(fakeButton, "bg-primary text-primary-foreground")}>
          {copy.vote}
        </span>
        <span className={cn(fakeButton, "ring-1 ring-foreground/15")}>
          {copy.accept}
        </span>
      </p>
    </div>
  );
}
