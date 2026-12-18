import { brand } from "@kaneo/branding";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import {
  FrameMarked,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { FlywheelStageExplorer } from "@/components/flywheel/flywheel-interactive";
import { FlywheelPageShell } from "@/components/flywheel/flywheel-page-shell";
import {
  CAPABILITIES_PAGE,
  FLYWHEEL_RELATED_ROUTES,
  FLYWHEEL_STAGES,
} from "@/lib/flywheel";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: CAPABILITIES_PAGE.meta.title,
  description: CAPABILITIES_PAGE.meta.description,
  alternates: { canonical: CAPABILITIES_PAGE.meta.canonical },
});

const DEEP_DIVE_LINKS = [
  {
    eyebrow: "QA & RELEASES",
    title: "Testing, QA Scorecards & Canary Releases",
    description:
      "Pre-auto guardrail eval gate, weighted live QA scorecards with critical-fail override, and staged releases with 1-click rollback.",
    href: "/product/testing",
  },
  {
    eyebrow: "OPERATOR & OPS",
    title: "Conversational Operator & Autopilot",
    description:
      "Web & Slack Operator console, operational spike detection, PR-style KB/Skill/Guidance diff proposals, and DAG workflows.",
    href: "/product/operator",
  },
  {
    eyebrow: "9+ CHANNELS",
    title: "Omnichannel Support (incl. Voice & Social)",
    description:
      "Web widget + 4 mobile SDKs, Email, Portal, Voice AI (Twilio/SIP/WebRTC), WhatsApp, Instagram, Messenger, Discord, SMS, Slack & GitHub.",
    href: "/channels",
  },
];

export default function CapabilitiesPage() {
  const interactiveFlywheel = (
    <section className="border-t border-border py-16 md:py-24">
      <div className="container-site">
        <SectionEyebrow
          left="INTERACTIVE AI FLYWHEEL"
          right="TRAIN -> TEST -> DEPLOY -> ANALYZE"
          accent
        />
        <SectionSplitHeading
          className="mt-6"
          lead="Click through all four stages"
          accent="of the grounded support loop"
          description={`Train on verified sources, test with QA scorecards & staged releases, deploy across 9+ channels including Voice & Social/SMS, and analyze with the Conversational Operator in ${name}.`}
        />
        <div className="mt-10">
          <FlywheelStageExplorer stages={FLYWHEEL_STAGES} />
        </div>
      </div>
    </section>
  );

  const platformDeepDives = (
    <section className="border-t border-border py-16 md:py-20">
      <div className="container-site">
        <SectionEyebrow
          left="SPECIALIZED CAPABILITIES"
          right="SHIPPED MODULES"
          accent
        />
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {DEEP_DIVE_LINKS.map((item) => (
            <FrameMarked
              key={item.href}
              tone="surface"
              className="flex flex-col justify-between p-6"
            >
              <div>
                <p className="eyebrow-mono">{item.eyebrow}</p>
                <h3 className="mt-3 text-lg font-medium text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>
              <a
                href={item.href}
                className="link-quiet mt-5 inline-flex items-center gap-1.5 border-t border-border pt-4 text-sm font-medium text-foreground"
              >
                Explore {item.title}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </a>
            </FrameMarked>
          ))}
        </div>
      </div>
    </section>
  );

  return (
    <FlywheelPageShell
      hero={CAPABILITIES_PAGE.hero}
      metrics={CAPABILITIES_PAGE.metrics}
      beforeBands={interactiveFlywheel}
      bands={CAPABILITIES_PAGE.bands}
      afterBands={platformDeepDives}
      related={FLYWHEEL_RELATED_ROUTES.capabilities}
      faqs={CAPABILITIES_PAGE.faqs}
      cta={{
        eyebrow: "CLOSE THE LOOP",
        title: `Put the ${name} AI Flywheel to work on your queue`,
        description:
          "Start in draft mode with zero risk, verify guardrails with deterministic evals, and scale without per-outcome fees.",
      }}
    />
  );
}
