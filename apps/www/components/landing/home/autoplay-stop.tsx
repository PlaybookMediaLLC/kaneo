import { Pause } from "lucide-react";
import { cn } from "@/lib/utils";

// Ends a tab set's autoplay for good (WCAG 2.2.2). Render it only while autoplay can run.
export function AutoplayStop({
  label,
  onStop,
  className,
}: {
  label: string;
  onStop: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onStop}
      aria-label={`Stop rotating ${label}`}
      title={`Stop rotating ${label}`}
      className={cn(
        "inline-grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-background/90 text-muted-foreground shadow-hairline ring-1 ring-foreground/10 backdrop-blur transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      <Pause className="size-3.5" aria-hidden="true" />
    </button>
  );
}
