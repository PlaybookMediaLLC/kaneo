// Shows: an AI summary in every conversation, for the teammate who picks it up.
// Code: apps/api/src/quills/assistant/support-ai.ts
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { Bubble } from "./bubble";
import { Initials } from "./initials";
import { surface } from "./surface";

export function AssistantSummary() {
  const copy = vignette.summary;
  return (
    <div className="mx-auto max-w-sm">
      <div className={cn(surface, "flex flex-col gap-2.5 p-4 pb-10")}>
        <p className="flex items-center gap-2 text-[12px] font-medium">
          <Initials initials={vignette.maya.initials} />
          {vignette.maya.name}
        </p>
        <Bubble from="customer">{copy.thread[0]}</Bubble>
        <Bubble from="team">{copy.thread[1]}</Bubble>
      </div>
      <div
        className={cn(
          surface,
          "relative -mt-7 ml-6 p-3.5 ring-violet-300 dark:ring-violet-500/40",
        )}
      >
        <p className="flex items-center gap-1.5 text-[12px] font-medium text-violet-700 dark:text-violet-300">
          <Sparkles className="size-3" aria-hidden="true" />
          {copy.label}
        </p>
        <p className="mt-1.5 text-[13px] leading-snug">{copy.body}</p>
      </div>
    </div>
  );
}
