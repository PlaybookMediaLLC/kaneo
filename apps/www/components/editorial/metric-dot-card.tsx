import { cn } from "@/lib/utils";

const DOT_COUNT = 20;

export function MetricDotCard({
  value,
  label,
  detail,
  fillRatio = 0.75,
  className,
}: {
  value: string;
  label: string;
  detail: string;
  /** Fraction from 0 to 1 for the 20-dot visual meter. */
  fillRatio?: number;
  className?: string;
}) {
  const filled = Math.max(
    1,
    Math.min(DOT_COUNT, Math.round(fillRatio * DOT_COUNT)),
  );
  return (
    <div
      className={cn(
        "flex flex-col justify-between border border-border bg-stone-50 p-6 dark:bg-ink-900",
        className,
      )}
    >
      <div>
        <p className="text-display-md font-normal text-foreground">{value}</p>
        <p className="mt-2 text-sm font-medium text-foreground">{label}</p>
        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
          {detail}
        </p>
      </div>
      <div aria-hidden="true" className="mt-6 grid grid-cols-20 gap-1">
        {Array.from({ length: DOT_COUNT }, (_, idx) => (
          <span
            key={idx}
            className={cn(
              "h-2 w-full",
              idx < filled
                ? "bg-foreground dark:bg-signal"
                : "bg-foreground/15",
            )}
          />
        ))}
      </div>
    </div>
  );
}
