"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { FrameMarked } from "@/components/editorial";
import {
  type CustomerSegment,
  type CustomerStory,
  type CustomerUseCase,
  customerSegments,
  customerUseCases,
} from "@/lib/customers";
import { cn } from "@/lib/utils";

export function CustomerDirectory({ stories }: { stories: CustomerStory[] }) {
  const [selectedUseCase, setSelectedUseCase] = useState<
    "All" | CustomerUseCase
  >("All");
  const [selectedSegment, setSelectedSegment] = useState<
    "All" | CustomerSegment
  >("All");

  const filtered = stories.filter((story) => {
    const matchesUseCase =
      selectedUseCase === "All" || story.useCase === selectedUseCase;
    const matchesSegment =
      selectedSegment === "All" || story.segment === selectedSegment;
    return matchesUseCase && matchesSegment;
  });

  return (
    <div>
      <div className="flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="eyebrow-mono mb-2.5">FILTER BY USE CASE</p>
          <div className="flex flex-wrap gap-2">
            {(["All", ...customerUseCases] as const).map((item) => {
              const active = selectedUseCase === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSelectedUseCase(item)}
                  aria-pressed={active}
                  className={cn(
                    "cursor-pointer border px-3 py-1.5 font-mono text-xs transition-colors motion-reduce:transition-none",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/50 hover:text-foreground",
                  )}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="eyebrow-mono mb-2.5">FILTER BY SEGMENT</p>
          <div className="flex flex-wrap gap-2">
            {(["All", ...customerSegments] as const).map((item) => {
              const active = selectedSegment === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSelectedSegment(item)}
                  aria-pressed={active}
                  className={cn(
                    "cursor-pointer border px-3 py-1.5 font-mono text-xs transition-colors motion-reduce:transition-none",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/50 hover:text-foreground",
                  )}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <FrameMarked tone="surface" className="mt-8 p-10 text-center">
          <p className="text-base font-medium text-foreground">
            No reference architectures match that exact combination.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Reset the filters to inspect all Customer Zero and reference
            deployment blueprints.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedUseCase("All");
              setSelectedSegment("All");
            }}
            className="mt-4 cursor-pointer border border-border bg-background px-4 py-2 font-mono text-xs text-foreground hover:bg-stone-100 dark:hover:bg-ink-850"
          >
            Reset filters
          </button>
        </FrameMarked>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {filtered.map((story) => (
            <FrameMarked
              key={story.slug}
              tone={story.badge === "Customer Zero" ? "signal" : "surface"}
              className="flex flex-col justify-between p-7 md:p-9"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="eyebrow-mono inline-flex items-center gap-2 text-foreground">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-block size-1.5",
                        story.badge === "Customer Zero"
                          ? "bg-signal"
                          : "bg-foreground/50",
                      )}
                    />
                    {story.badge}
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    {story.useCase} · {story.segment}
                  </span>
                </div>

                <h2 className="mt-5 text-2xl font-normal tracking-tight text-balance text-foreground md:text-[26px]">
                  <a
                    href={`/customers/${story.slug}`}
                    className="hover:underline"
                  >
                    {story.title}
                  </a>
                </h2>

                <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                  {story.summary}
                </p>

                <dl className="mt-6 grid grid-cols-3 gap-3 border-y border-border py-4">
                  {story.metrics.map((metric) => (
                    <div key={metric.label}>
                      <dt className="font-mono text-[11px] text-muted-foreground">
                        {metric.label}
                      </dt>
                      <dd className="mt-1 text-xl font-normal text-foreground">
                        {metric.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-5 flex flex-wrap gap-2">
                  {story.channelsEnabled.slice(0, 4).map((channel) => (
                    <span
                      key={channel}
                      className="border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-muted-foreground"
                    >
                      {channel}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-7 flex items-center justify-between border-t border-border pt-5">
                <span className="text-xs text-muted-foreground">
                  {story.teamProfile}
                </span>
                <a
                  href={`/customers/${story.slug}`}
                  className="link-quiet inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-foreground"
                >
                  Read blueprint
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </FrameMarked>
          ))}
        </div>
      )}
    </div>
  );
}
