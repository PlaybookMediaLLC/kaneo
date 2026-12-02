"use client";

import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { useAutoplay } from "@/hooks/use-autoplay";
import { cn } from "@/lib/utils";
import { AutoplayStop } from "./autoplay-stop";
import { Panel, type Tone } from "./kit";
import { ProgressLine } from "./progress-line";

export type FeatureItem = {
  title: string;
  body: string;
  href?: string;
  visual: ReactNode;
};

const step = 7000;

// A numbered list that works as vertical tabs: the active point opens, a line runs while it
// autoplays, and the panel beside it shows that point's vignette.
export function FeatureTabs({
  label,
  items,
  tone,
  reverse = false,
}: {
  label: string;
  items: FeatureItem[];
  tone: Tone;
  /** Put the visual on the left from md up. */
  reverse?: boolean;
}) {
  const { ref, index, select, playing, stopped, stop } =
    useAutoplay<HTMLDivElement>(items.length, step);
  return (
    <Tabs
      ref={ref}
      value={index}
      onValueChange={(value) => select(Number(value))}
      orientation="vertical"
      className={cn(
        "grid gap-0",
        reverse ? "md:grid-cols-[3fr_2fr]" : "md:grid-cols-[2fr_3fr]",
      )}
    >
      <TabsList
        variant="underline"
        aria-label={label}
        className={cn(
          "w-full items-stretch justify-start gap-0 px-0! py-0! *:data-[slot=tabs-tab]:hover:bg-stone-50 dark:*:data-[slot=tabs-tab]:hover:bg-graphite-800",
          reverse ? "md:order-last md:border-l" : "md:border-r",
        )}
      >
        {items.map((item, i) => (
          <TabsTab
            key={item.title}
            value={i}
            className="group relative h-auto! flex-col items-start! justify-start gap-0 rounded-none border-0 px-6 py-6 text-left whitespace-normal not-first:border-t not-first:border-border focus-visible:ring-inset sm:h-auto! md:px-10"
          >
            <span className="flex items-baseline gap-3">
              <span
                aria-hidden="true"
                className="text-sm font-medium tabular-nums text-muted-foreground"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="text-lg font-medium tracking-[-0.01em] text-foreground/65 transition-colors group-hover:text-foreground group-data-active:text-foreground">
                {item.title}
              </span>
            </span>
            {/* The body is read in the panel; here it is only shown. Rows open
                by animating the grid track from 0fr to 1fr. */}
            <span
              aria-hidden="true"
              className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-300 ease-out group-data-active:grid-rows-[1fr]"
            >
              <span className="overflow-hidden">
                <span className="block pt-1.5 pl-[2.1rem] text-[15px] leading-relaxed font-normal text-muted-foreground">
                  {item.body}
                </span>
              </span>
            </span>
            {playing && i === index && (
              <ProgressLine key={index} duration={step} />
            )}
          </TabsTab>
        ))}
      </TabsList>
      {items.map((item, i) => (
        <TabsPanel
          key={item.title}
          value={i}
          className="relative border-t md:border-t-0"
        >
          {/* The point is read first; the picture only illustrates it. */}
          <p className="sr-only">{item.body}</p>
          <Panel tone={tone} className="h-full min-h-[22rem] md:min-h-[30rem]">
            <div
              aria-hidden="true"
              className="animate-in fade-in zoom-in-[0.98] duration-300 ease-out motion-reduce:animate-none"
            >
              {item.visual}
            </div>
          </Panel>
          {!stopped && (
            <AutoplayStop
              label={label}
              onStop={stop}
              className="absolute bottom-4 left-4"
            />
          )}
          {item.href && (
            <a
              href={item.href}
              className="mx-6 my-4 inline-flex min-h-9 items-center gap-1 rounded-full md:absolute md:right-4 md:bottom-4 md:m-0 bg-background px-3 text-[13px] font-medium shadow-hairline ring-1 ring-foreground/10 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:bg-ink-850"
            >
              Learn more
              <span className="sr-only"> about {item.title}</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          )}
        </TabsPanel>
      ))}
    </Tabs>
  );
}
