import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// A floating annotation pinned to a vignette, like a label on a product shot.
export function Callout({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "absolute z-10 inline-flex items-center gap-1.5 rounded-md bg-graphite-900 px-2.5 py-1.5 font-mono text-[10.5px] font-medium tracking-wide text-paper-50 uppercase shadow-raised dark:bg-paper-50 dark:text-graphite-900",
        className,
      )}
    >
      {children}
    </span>
  );
}
