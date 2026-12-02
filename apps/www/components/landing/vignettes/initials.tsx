import { cn } from "@/lib/utils";

// A person's avatar: initials on a soft tint, as in the product's inbox.
export function Initials({
  initials,
  className,
}: {
  initials: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid size-6 shrink-0 place-items-center rounded-full bg-stone-100 text-[12px] font-semibold text-foreground/70 ring-2 ring-background dark:bg-ink-850",
        className,
      )}
    >
      {initials}
    </span>
  );
}
