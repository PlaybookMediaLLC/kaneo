import { Sparkles, StickyNote } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type From = "customer" | "team" | "assistant" | "note";

const styles: Record<From, string> = {
  customer: "self-start rounded-bl-md bg-stone-100 dark:bg-ink-850",
  team: "self-end rounded-br-md bg-graphite-900 text-paper-50 dark:bg-paper-50 dark:text-graphite-900",
  assistant:
    "self-start rounded-bl-md bg-violet-50 ring-1 ring-violet-200 dark:bg-violet-500/10 dark:ring-violet-500/30",
  note: "max-w-none self-stretch rounded-xl bg-amber-50 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:ring-amber-500/30",
};

// One message in a vignette thread. Notes and assistant replies carry a small label.
export function Bubble({
  from,
  label,
  children,
  className,
}: {
  from: From;
  label?: string;
  children: ReactNode;
  className?: string;
}) {
  const Icon = from === "note" ? StickyNote : Sparkles;
  return (
    <div
      className={cn(
        "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-snug",
        styles[from],
        className,
      )}
    >
      {label && (
        <p
          className={cn(
            "mb-1 flex items-center gap-1 text-[12px] font-medium",
            from === "note"
              ? "text-amber-800 dark:text-amber-300"
              : "text-violet-700 dark:text-violet-300",
          )}
        >
          <Icon className="size-3" aria-hidden="true" />
          {label}
        </p>
      )}
      {children}
    </div>
  );
}
