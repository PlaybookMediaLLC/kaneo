"use client";

import { type ReactNode, useState } from "react";
import { cn } from "@/lib/utils";

export type SelectorItem = {
  id: string;
  title: string;
  body: string;
  points: { lead: string; text: string }[];
  visual: ReactNode;
};

// A numbered list of a product's parts beside one large picture, as on Polar's product pages:
// pick a row and the picture changes. Below lg every row is open with its own picture, so
// nothing depends on the selection.
export function FeatureSelector({ items }: { items: SelectorItem[] }) {
  const [active, setActive] = useState(0);

  return (
    <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <ol className="min-w-0 border-b">
        {items.map((item, index) => {
          const open = index === active;
          return (
            <li key={item.id} id={item.id} className="border-t">
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-expanded={open}
                aria-controls={`${item.id}-detail`}
                className="group flex w-full cursor-pointer items-baseline gap-5 py-5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="w-6 shrink-0 font-mono text-[13px] tabular-nums text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span
                  className={cn(
                    "text-[19px] leading-snug tracking-[-0.01em] transition-colors",
                    open
                      ? "text-foreground"
                      : "text-muted-foreground group-hover:text-foreground max-lg:text-foreground",
                  )}
                >
                  {item.title}
                </span>
              </button>
              <div
                id={`${item.id}-detail`}
                className={cn("pb-6 pl-11", !open && "lg:hidden")}
              >
                <p className="text-[15px] leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
                {item.points.length > 0 && (
                  <dl className="mt-4 space-y-2 text-[14px] leading-relaxed">
                    {item.points.map((point) => (
                      <div key={point.lead} className="flex gap-3">
                        <dt className="shrink-0 text-foreground">
                          {point.lead}
                        </dt>
                        <dd className="text-muted-foreground">{point.text}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <div className="mt-6 lg:hidden">{item.visual}</div>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="hidden min-w-0 lg:block">
        <div className="sticky top-[152px]">{items[active]?.visual}</div>
      </div>
    </div>
  );
}
