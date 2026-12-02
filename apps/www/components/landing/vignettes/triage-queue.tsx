// Shows: a triage queue where new feedback waits to be sorted.
// Code: apps/web/src/quills/pages/team-triage
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { surface } from "./surface";

const dots: Record<string, string> = {
  Features: "bg-amber-500",
  Bugs: "bg-red-500",
  Integrations: "bg-indigo-500",
};

export function TriageQueue() {
  const copy = vignette.triage;
  return (
    <div className={cn(surface, "p-3")}>
      <p className="flex items-center justify-between px-1 text-[12px] font-medium text-muted-foreground">
        {copy.title}
        <span className="tabular-nums">{copy.items.length}</span>
      </p>
      <ul className="mt-1.5 divide-y">
        {copy.items.map((item) => (
          <li key={item.title} className="flex items-center gap-2 px-1 py-2">
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn("size-1.5 rounded-full", dots[item.board])}
                />
                {item.board}
              </span>
              <span className="block truncate text-[13px] font-medium">
                {item.title}
              </span>
            </span>
            <span className="text-[12px] tabular-nums text-muted-foreground">
              {item.age}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
