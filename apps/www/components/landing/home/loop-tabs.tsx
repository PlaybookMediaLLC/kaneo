"use client";

import type { ReactNode } from "react";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";

export type LoopStep = {
  label: string;
  title: string;
  subtitle: string;
  body: string;
  visual: ReactNode;
};

// The feedback loop as a row of square tabs over one panel, after unkey.com's workflow tabs:
// the step's words on the left, its real screen on the right, a hatched band underneath.
// Every panel stays in the page for search engines and screen readers; phones scroll the tabs.
export function LoopTabs({ steps }: { steps: LoopStep[] }) {
  return (
    <Tabs defaultValue={0} className="gap-0">
      <TabsList
        variant="underline"
        className="grid w-full auto-cols-[minmax(9rem,1fr)] grid-flow-col justify-stretch gap-0 overflow-x-auto border py-0 data-[orientation=horizontal]:py-0"
      >
        {steps.map((step, index) => (
          <TabsTab
            key={step.label}
            value={index}
            className="h-12 rounded-none border-0 border-r text-[15px] font-normal last:border-r-0 data-active:bg-card sm:h-12 sm:text-[15px]"
          >
            <span className="mr-2 font-mono text-[11px] text-muted-foreground tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
            {step.label}
          </TabsTab>
        ))}
      </TabsList>
      {steps.map((step, index) => (
        <TabsPanel
          key={step.label}
          value={index}
          keepMounted
          className="grid border-x border-b data-[hidden]:hidden lg:grid-cols-[2fr_3fr]"
        >
          <div className="flex flex-col justify-center p-8 md:p-12">
            <h3 className="text-display-sm text-balance">
              <span className="block">{step.title}</span>
              <span className="block text-muted-foreground">
                {step.subtitle}
              </span>
            </h3>
            <p className="mt-6 max-w-sm text-pretty text-[15px] leading-relaxed text-muted-foreground">
              {step.body}
            </p>
          </div>
          <div className="min-w-0 border-t lg:border-t-0 lg:border-l">
            {step.visual}
          </div>
        </TabsPanel>
      ))}
      <div aria-hidden="true" className="h-10 border-x border-b bg-hatch" />
    </Tabs>
  );
}
