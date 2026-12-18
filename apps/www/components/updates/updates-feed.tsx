"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { FrameMarked } from "@/components/editorial";
import {
  type ProductUpdate,
  type UpdateCategory,
  updateCategories,
} from "@/lib/updates";
import { cn } from "@/lib/utils";

export function UpdatesFeed({ updates }: { updates: ProductUpdate[] }) {
  const [selected, setSelected] = useState<"All" | UpdateCategory>("All");

  const filtered =
    selected === "All"
      ? updates
      : updates.filter((item) => item.category === selected);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div className="flex flex-wrap gap-2">
          {(["All", ...updateCategories] as const).map((category) => {
            const active = selected === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelected(category)}
                aria-pressed={active}
                className={cn(
                  "cursor-pointer border px-3 py-1.5 font-mono text-xs transition-colors motion-reduce:transition-none",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-background text-muted-foreground hover:border-foreground/50 hover:text-foreground",
                )}
              >
                {category}
              </button>
            );
          })}
        </div>
        <p className="font-mono text-xs text-muted-foreground">
          Showing {filtered.length} of {updates.length} milestones
        </p>
      </div>

      <div className="mt-8 space-y-6">
        {filtered.map((update, idx) => (
          <FrameMarked
            key={update.slug}
            tone={idx === 0 && selected === "All" ? "signal" : "surface"}
            className="p-7 md:p-9"
          >
            <div className="grid gap-6 md:grid-cols-[12rem_1fr]">
              <div className="space-y-2">
                <time
                  dateTime={update.date}
                  className="block font-mono text-xs text-muted-foreground"
                >
                  {update.displayDate}
                </time>
                <span className="inline-block border border-border bg-background px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-foreground">
                  {update.category}
                </span>
              </div>

              <div>
                <h2 className="text-2xl font-normal tracking-tight text-foreground">
                  <a
                    href={`/updates/${update.slug}`}
                    className="hover:underline"
                  >
                    {update.title}
                  </a>
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                  {update.summary}
                </p>

                <ul className="mt-5 grid gap-2 border-t border-border pt-5 text-sm text-muted-foreground sm:grid-cols-2">
                  {update.highlights.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-2 size-1.5 shrink-0 bg-foreground/50 dark:bg-signal"
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6">
                  <a
                    href={`/updates/${update.slug}`}
                    className="link-quiet inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
                  >
                    Read release details
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </FrameMarked>
        ))}
      </div>
    </div>
  );
}
