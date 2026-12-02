// Shows: the assistant answers widget conversations from your help articles and names its sources.
// Code: apps/api/src/quills/widget/kb-ask.ts
import { BookOpen, CircleCheck, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { Bubble } from "./bubble";
import { Callout } from "./callout";
import { pill, surface } from "./surface";

export function AssistantAnswer() {
  const copy = vignette.answer;
  return (
    <div className="relative mx-auto max-w-sm">
      <Callout className="-top-3 -right-1 sm:-right-6">
        <CircleCheck className="size-3" aria-hidden="true" />
        {copy.callout}
      </Callout>
      <div className={cn(surface, "overflow-hidden")}>
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <span className="grid size-6 place-items-center rounded-full bg-violet-600 text-paper-50">
            <Sparkles className="size-3.5" aria-hidden="true" />
          </span>
          <span className="text-[13px] font-semibold">
            {vignette.sources.node}
          </span>
        </div>
        <div className="flex flex-col gap-2.5 p-4">
          <Bubble
            from="customer"
            className="self-end rounded-br-md rounded-bl-2xl bg-indigo-600 text-paper-50"
          >
            {copy.question}
          </Bubble>
          <Bubble from="assistant">
            {copy.reply}
            <span className="mt-2.5 flex flex-wrap gap-1.5">
              {copy.sources.map((source) => (
                <span key={source} className={cn(pill, "bg-background")}>
                  <BookOpen className="size-3" aria-hidden="true" />
                  {source}
                </span>
              ))}
            </span>
          </Bubble>
        </div>
      </div>
    </div>
  );
}
