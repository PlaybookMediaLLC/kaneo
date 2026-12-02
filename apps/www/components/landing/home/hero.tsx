"use client";

import { ArrowRight } from "lucide-react";
import { FadeIn } from "@/components/landing/fade-in";
import { ProductShowcase } from "@/components/landing/product-showcase";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { home, links } from "@/lib/home";
import { AssistantMock } from "./mocks/assistant-mock";
import { HelpCenterMock } from "./mocks/help-center-mock";
import { InboxMock } from "./mocks/inbox-mock";
import { RoadmapMock } from "./mocks/roadmap-mock";

const panels = {
  inbox: <InboxMock />,
  assistant: <AssistantMock />,
  help: <HelpCenterMock />,
  feedback: <RoadmapMock />,
  projects: <ProductShowcase />,
};

export function Hero() {
  const copy = home.hero;
  return (
    <section className="px-6 pt-16 pb-20 md:pt-24 md:pb-28">
      <div className="mx-auto w-full max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <FadeIn>
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              {copy.eyebrow}
            </p>
            <h1 className="mt-5 text-balance text-4xl font-medium leading-[1.04] tracking-[-0.02em] md:text-[56px]">
              {copy.title}{" "}
              <span className="text-primary">{copy.titleAccent}</span>
            </h1>
          </FadeIn>
          <FadeIn delay={60}>
            <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground">
              {copy.description}
            </p>
          </FadeIn>
          <FadeIn delay={120}>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button
                size="lg"
                className="h-12 gap-2 px-5"
                render={<a href={links.signUp} />}
              >
                {copy.primaryCta}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-12 px-5"
                render={<a href={links.selfHost} />}
              >
                {copy.secondaryCta}
              </Button>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{copy.note}</p>
            <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              {copy.proof.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </FadeIn>
        </div>

        <FadeIn delay={180} className="mt-14">
          <Tabs defaultValue="inbox" className="gap-6">
            <TabsList
              variant="underline"
              aria-label="Product areas"
              className="mx-auto max-w-full overflow-x-auto px-1 text-muted-foreground"
            >
              {home.tabs.map((tab) => (
                <TabsTab key={tab.id} value={tab.id} className="px-3">
                  {tab.label}
                </TabsTab>
              ))}
            </TabsList>
            {home.tabs.map((tab) => (
              <TabsPanel
                key={tab.id}
                value={tab.id}
                className="mx-auto w-full max-w-5xl animate-in fade-in duration-200 motion-reduce:animate-none"
              >
                {panels[tab.id as keyof typeof panels]}
              </TabsPanel>
            ))}
          </Tabs>
        </FadeIn>
      </div>
    </section>
  );
}
