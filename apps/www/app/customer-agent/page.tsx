import { brand } from "@kaneo/branding";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import {
  FrameMarked,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { FlywheelPageShell } from "@/components/flywheel/flywheel-page-shell";
import { CustomerAgentVisual } from "@/components/flywheel/flywheel-visuals";
import { CUSTOMER_AGENT_PAGE, FLYWHEEL_RELATED_ROUTES } from "@/lib/flywheel";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: CUSTOMER_AGENT_PAGE.meta.title,
  description: CUSTOMER_AGENT_PAGE.meta.description,
  alternates: { canonical: CUSTOMER_AGENT_PAGE.meta.canonical },
});

export default function CustomerAgentPage() {
  const { letter, pillars } = CUSTOMER_AGENT_PAGE;

  const editorialSections = (
    <>
      <section className="py-16 md:py-24">
        <div className="container-site">
          <SectionEyebrow
            left={letter.eyebrowLeft}
            right={letter.eyebrowRight}
            accent
          />
          <div className="mt-8 grid gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
            <div>
              <h2 className="text-display-sm text-balance md:text-display-md">
                {letter.heading}
              </h2>
              <div className="mt-6 space-y-5 text-[16px] leading-[1.75] text-muted-foreground">
                {letter.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 28)}>{paragraph}</p>
                ))}
              </div>
              <div className="mt-8 border-t border-border pt-5">
                <p className="text-sm font-medium text-foreground">
                  {letter.signature}
                </p>
                <p className="text-xs text-muted-foreground">{letter.role}</p>
              </div>
            </div>

            <aside aria-label="Architecture principles" className="space-y-4">
              {letter.callouts.map((callout) => (
                <FrameMarked key={callout.index} tone="surface" className="p-5">
                  <p className="eyebrow-mono text-foreground">
                    [{callout.index}] {callout.label.toUpperCase()}
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                    {callout.body}
                  </p>
                </FrameMarked>
              ))}
            </aside>
          </div>
        </div>
      </section>

      <section className="border-t border-border py-16 md:py-24">
        <div className="container-site">
          <SectionEyebrow
            left="THREE LIFECYCLE PILLARS"
            right="ONE DATA MODEL"
            accent
          />
          <SectionSplitHeading
            className="mt-6"
            lead="One loop from customer question"
            accent="to shipped release notification"
            description={`Most tools treat support, feedback, and engineering work as separate databases. ${name} runs them on one workspace model so context never drops at the handoff.`}
          />
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {pillars.map((pillar) => (
              <FrameMarked
                key={pillar.index}
                tone="surface"
                className="flex flex-col justify-between p-6"
              >
                <div>
                  <p className="eyebrow-mono text-foreground">
                    [{pillar.index}] {pillar.eyebrow}
                  </p>
                  <h3 className="mt-4 text-xl font-medium leading-snug text-foreground">
                    {pillar.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                    {pillar.description}
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-border pt-4">
                    {pillar.points.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted-foreground"
                      >
                        <Check
                          className="mt-0.5 size-3.5 shrink-0 text-foreground"
                          aria-hidden="true"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href={pillar.href}
                  className="link-quiet mt-6 inline-flex items-center gap-1.5 border-t border-border pt-4 text-sm font-medium text-foreground"
                >
                  {pillar.cta}
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </a>
              </FrameMarked>
            ))}
          </div>
        </div>
      </section>
    </>
  );

  return (
    <FlywheelPageShell
      hero={CUSTOMER_AGENT_PAGE.hero}
      visual={<CustomerAgentVisual />}
      beforeBands={editorialSections}
      bands={CUSTOMER_AGENT_PAGE.operationsAndEngine}
      related={FLYWHEEL_RELATED_ROUTES["customer-agent"]}
      faqs={CUSTOMER_AGENT_PAGE.faqs}
      cta={{
        eyebrow: "ONE PLATFORM · ONE GROUNDED AGENT",
        title: `See how ${name} handles your real docs and queue`,
        description:
          "Start in isolated draft mode, run the deterministic eval gate, and connect your feedback loop in one afternoon.",
      }}
    />
  );
}
