// Shows: questions the AI couldn't answer, counted by the conversations that asked them.
// Code: apps/web/src/quills/pages/team-knowledge
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { pill, surface } from "./surface";

export function KnowledgeGaps() {
  const copy = vignette.gaps;
  return (
    <div className={cn(surface, "p-3")}>
      <p className="px-1 text-[12px] font-medium text-muted-foreground">
        {copy.title}
      </p>
      <ul className="mt-1.5 divide-y">
        {copy.items.map((item) => (
          <li key={item.question} className="flex items-center gap-2 px-1 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium">
                {item.question}
              </span>
              <span className="block text-[12px] text-muted-foreground">
                {item.count}
              </span>
            </span>
            <span
              className={cn(
                pill,
                "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
              )}
            >
              {copy.tag}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
