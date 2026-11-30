import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Window chrome shared by every product mock. It is a figure so screen readers
// announce the contents as sample data, not as a working app.
export function MockFrame({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <figure
      className={cn(
        "overflow-hidden rounded-xl border bg-card shadow-[0_24px_48px_-24px_rgb(31_30_28/0.18)]",
        className,
      )}
    >
      <figcaption className="sr-only">
        Sample {title} screen with example data
      </figcaption>
      <div
        className="flex h-9 items-center gap-2 border-b px-3"
        aria-hidden="true"
      >
        <span className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-stone-200 dark:bg-graphite-700" />
          <span className="size-2.5 rounded-full bg-stone-200 dark:bg-graphite-700" />
          <span className="size-2.5 rounded-full bg-stone-200 dark:bg-graphite-700" />
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {title}
        </span>
      </div>
      {children}
    </figure>
  );
}
