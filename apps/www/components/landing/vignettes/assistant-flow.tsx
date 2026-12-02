// Shows: each question is answered, handed to the team, or kept as a knowledge gap that comes back as a draft to approve.
// Code: apps/api/src/quills/assistant/knowledge-suggestions.ts
import {
  ArrowRight,
  CircleCheck,
  CircleHelp,
  MessageCircle,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { surface } from "./surface";

const icons = [CircleCheck, UserRound, CircleHelp];

export function AssistantFlow() {
  const copy = vignette.flow;
  return (
    <div className="grid items-center gap-3 sm:grid-cols-[10rem_1.5rem_minmax(0,1fr)] sm:gap-0">
      <div className={cn(surface, "flex items-center gap-2 px-3.5 py-3")}>
        <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
        <span className="text-[13px] font-semibold">{copy.question}</span>
      </div>
      <div
        aria-hidden="true"
        className="hidden self-stretch py-[22px] pl-px sm:block"
      >
        <div className="h-full rounded-l-lg border-y border-l border-graphite-900/35" />
      </div>
      <ul className="space-y-2">
        {copy.outcomes.map((outcome, index) => {
          const Icon = icons[index];
          const gap = index === copy.outcomes.length - 1;
          return (
            <li
              key={outcome}
              className={cn(
                surface,
                "flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-2.5",
              )}
            >
              <span className="flex items-center gap-2 text-[13px] font-medium">
                <Icon
                  className={cn(
                    "size-4 shrink-0",
                    index === 0 ? "text-emerald-600" : "text-muted-foreground",
                  )}
                  aria-hidden="true"
                />
                {outcome}
              </span>
              {gap && (
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                  {copy.gap.map((step, i) => (
                    <span key={step} className="flex items-center gap-1.5">
                      {i > 0 && (
                        <ArrowRight className="size-3" aria-hidden="true" />
                      )}
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 ring-1 ring-foreground/10",
                          i === copy.gap.length - 1 &&
                            "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
                        )}
                      >
                        {step}
                      </span>
                    </span>
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
