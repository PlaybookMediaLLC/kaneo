// Shows: relevant help articles appear while a customer writes a question.
// Code: apps/web/src/quills/portal/help-suggestions.tsx
import { ArrowUpRight, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { surface } from "./surface";

export function HelpSuggestions() {
  const copy = vignette.suggestions;
  return (
    <div className={cn(surface, "mx-auto max-w-sm p-4")}>
      <p className="rounded-lg px-3 py-2.5 text-[13px] ring-2 ring-indigo-500/40">
        {copy.draft}
        <span
          aria-hidden="true"
          className="ml-0.5 inline-block h-3.5 w-px translate-y-0.5 bg-foreground motion-safe:animate-pulse"
        />
      </p>
      <p className="mt-4 text-[12px] font-medium text-muted-foreground">
        {copy.label}
      </p>
      <ul className="mt-2 space-y-1.5">
        {copy.articles.map((article) => (
          <li
            key={article}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium ring-1 ring-foreground/10"
          >
            <BookOpen
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="flex-1">{article}</span>
            <ArrowUpRight
              className="size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
