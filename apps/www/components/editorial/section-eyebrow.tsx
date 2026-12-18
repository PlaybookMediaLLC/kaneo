import { cn } from "@/lib/utils";

export function SectionEyebrow({
  left,
  right,
  accent = false,
  className,
}: {
  left: string;
  right?: string;
  accent?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border pt-4",
        className,
      )}
    >
      <span className="eyebrow-mono inline-flex items-center gap-2">
        <span
          aria-hidden="true"
          className={cn(
            "inline-block size-1.5",
            accent ? "bg-signal" : "bg-foreground/45",
          )}
        />
        {left}
      </span>
      {right && <span className="eyebrow-mono">{right}</span>}
    </div>
  );
}
