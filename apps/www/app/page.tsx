import { Footer } from "@/components/landing/footer";
import { FounderStatement } from "@/components/landing/founder-statement";
import { AnnouncementBar } from "@/components/landing/home/announcement-bar";
import { AssistantSection } from "@/components/landing/home/assistant-section";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import { HelpCenterSection } from "@/components/landing/home/help-center-section";
import { Hero } from "@/components/landing/home/hero";
import { InboxSection } from "@/components/landing/home/inbox-section";
import { IntegrationsStrip } from "@/components/landing/home/integrations-strip";
import { LoopSection } from "@/components/landing/home/loop-section";
import { OpenSourceSection } from "@/components/landing/home/open-source-section";
import { Testimonials } from "@/components/landing/home/testimonials";
import { UseCases } from "@/components/landing/home/use-cases";
import { WorkflowsSection } from "@/components/landing/home/workflows-section";
import { Navbar } from "@/components/landing/navbar";
import { SectionSeparator } from "@/components/landing/section-separator";
import { Sponsors } from "@/components/landing/sponsors";

// Section order mirrors chatwoot.com; see REDESIGN_PLAN.md §3 for each substitution.
const numbered = [
  ["assistant", AssistantSection],
  ["inbox", InboxSection],
  ["loop", LoopSection],
  ["workflows", WorkflowsSection],
  ["help-center", HelpCenterSection],
  ["use-cases", UseCases],
  ["open-source", OpenSourceSection],
] as const;

export default function HomePage() {
  return (
    <>
      <AnnouncementBar />
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <Hero />
        <IntegrationsStrip />
        {numbered.map(([id, Section], index) => (
          <SectionSeparator key={id}>
            <Section index={index + 1} total={numbered.length} />
          </SectionSeparator>
        ))}
        <SectionSeparator>
          <FounderStatement />
        </SectionSeparator>
        <SectionSeparator>
          <Sponsors />
        </SectionSeparator>
        <Testimonials />
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
