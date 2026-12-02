// Shows: help center articles are one of the knowledge sources the assistant answers from.
// Code: apps/web/src/quills/pages/settings-conversations-ai
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { surface } from "./surface";

export function HelpKnowledge() {
  const copy = vignette.knowledge;
  return (
    <div className={cn(surface, "mx-auto max-w-sm p-5")}>
      <p className="text-[15px] font-semibold">{copy.title}</p>
      <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
        {copy.text}
      </p>
      <ul className="mt-4 divide-y border-y">
        {copy.sources.map((source, index) => (
          <li
            key={source.label}
            className={cn(
              "flex items-center justify-between py-2.5 text-[13px] font-medium",
              index > 0 && "text-foreground/70",
            )}
          >
            {source.label}
            {/* Switches drawn in their state; pictures, not controls. */}
            <span
              aria-hidden="true"
              className={cn(
                "relative h-5 w-9 rounded-full transition-colors",
                source.on ? "bg-primary" : "bg-stone-200 dark:bg-graphite-700",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-4 rounded-full bg-paper-50 shadow-hairline",
                  source.on ? "right-0.5" : "left-0.5",
                )}
              />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
