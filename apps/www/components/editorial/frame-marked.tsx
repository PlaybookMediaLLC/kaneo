import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

type FrameTone = "default" | "surface" | "signal";

const toneClasses: Record<FrameTone, string> = {
  default: "bg-background border-border",
  surface: "bg-stone-50 dark:bg-ink-900 border-border",
  signal: "bg-stone-50 dark:bg-ink-900 border-foreground/20",
};

const tickClasses: Record<FrameTone, string> = {
  default: "bg-foreground/30",
  surface: "bg-foreground/30",
  signal: "bg-signal",
};

export function FrameMarked({
  children,
  tone = "default",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & {
  children: ReactNode;
  tone?: FrameTone;
}) {
  const tick = cn("pointer-events-none absolute size-1.5", tickClasses[tone]);
  return (
    <div
      {...props}
      className={cn("relative min-w-0 border", toneClasses[tone], className)}
    >
      <span aria-hidden="true" className={cn(tick, "-top-[3px] -left-[3px]")} />
      <span
        aria-hidden="true"
        className={cn(tick, "-top-[3px] -right-[3px]")}
      />
      <span
        aria-hidden="true"
        className={cn(tick, "-bottom-[3px] -left-[3px]")}
      />
      <span
        aria-hidden="true"
        className={cn(tick, "-right-[3px] -bottom-[3px]")}
      />
      {children}
    </div>
  );
}
