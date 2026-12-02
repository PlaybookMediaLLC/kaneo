"use client";

import { ArrowUpRight, Check } from "lucide-react";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { home } from "@/lib/home";
import { SectionHeading } from "./section-heading";

export function UseCases({ index, total }: { index: number; total: number }) {
  const copy = home.useCases;
  return (
    <section
      id="use-cases"
      className="scroll-mt-20 px-6 py-20 md:py-32"
      aria-labelledby="use-cases-title"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id="use-cases-title"
          index={index}
          total={total}
          eyebrow={copy.eyebrow}
          title={copy.title}
        />
        <Tabs defaultValue={copy.tabs[0].id} className="mt-10 gap-6">
          <TabsList
            variant="underline"
            aria-label="Use cases"
            className="w-full justify-start overflow-x-auto border-b px-1 text-muted-foreground"
          >
            {copy.tabs.map((tab, tabIndex) => (
              <TabsTab
                key={tab.id}
                value={tab.id}
                className="grow-0 gap-2 px-3"
              >
                <span
                  aria-hidden="true"
                  className="font-mono text-[11px] text-muted-foreground"
                >
                  {String(tabIndex + 1).padStart(2, "0")}
                </span>
                {tab.label}
              </TabsTab>
            ))}
          </TabsList>
          {copy.tabs.map((tab) => (
            <TabsPanel
              key={tab.id}
              value={tab.id}
              className="rounded-xl border bg-card p-8"
            >
              <h3 className="text-2xl font-medium tracking-tight">
                {tab.heading}
              </h3>
              <ul className="mt-6 space-y-3">
                {tab.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-3 text-sm">
                    <Check
                      className="mt-0.5 size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    {bullet}
                  </li>
                ))}
              </ul>
              <a
                href={tab.href}
                className="mt-8 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                {copy.cta}
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </a>
            </TabsPanel>
          ))}
        </Tabs>
      </div>
    </section>
  );
}
