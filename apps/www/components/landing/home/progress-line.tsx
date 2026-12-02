import { cn } from "@/lib/utils";

// Fills over one autoplay step. Key it by the step so it restarts with the timer.
export function ProgressLine({
  duration,
  className,
}: {
  duration: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left animate-progress bg-primary",
        className,
      )}
      style={{ animationDuration: `${duration}ms` }}
    />
  );
}
