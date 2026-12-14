import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { CustomerDirectory } from "@/components/customers/customer-directory";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  MetricDotCard,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { customerStories } from "@/lib/customers";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: `Customer Zero & Reference Architectures`,
  description: `Authentic deployment blueprints and Customer Zero architecture showing how support, AI guardrails, feedback boards, and engineering teams run together on ${name}.`,
  alternates: { canonical: "/customers" },
});

const faqs = [
  {
    question:
      "Why do these stories say Customer Zero and Reference Architecture?",
    answer: `We believe transparency builds more trust than synthetic social proof. Rather than publishing fabricated third-party logos or invented customer quotes, we document our own live Customer Zero workspace alongside detailed reference architectures grounded strictly in shipped ${name} capabilities.`,
  },
  {
    question: "Can we partner as a published design-partner case study?",
    answer: `Yes. Teams running ${name} in production who want to share real architectural lessons, rollout timelines, and metrics can reach out through our support or sales channels to be featured once verified.`,
  },
  {
    question: "Are all capabilities shown in these blueprints shipped today?",
    answer: `Yes. Every channel, guardrail, eval gate, MCP approval flow, multi-brand setting, and changelog workflow referenced across these architectures maps directly to production code in ${name}.`,
  },
];

export default function CustomersPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="CUSTOMER ZERO & REFERENCE ARCHITECTURES"
          title="Real deployment architectures, zero fabricated logos"
          highlight="zero fabricated logos"
          description={`Inspect how our own team runs ${name} as Customer Zero, plus three production-ready reference architectures for B2B SaaS, multi-brand agencies, and developer platforms.`}
          primaryCta={{
            href: "/customers/customer-zero",
            label: "Read Customer Zero",
          }}
          secondaryCta={{
            href: "/deployment-services",
            label: "Deployment services",
          }}
          badges={[
            "100% grounded in shipped code",
            "No synthetic quotes or fake logos",
            "Phase-by-phase rollout timelines",
          ]}
        />

        <section className="border-b border-border py-14 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="ARCHITECTURE BENCHMARKS"
              right="SHIPPED PLATFORM GUARANTEES"
              accent
            />
            <SectionSplitHeading
              className="mt-6"
              lead="Built for verifiable operations"
              accent="across every support and product surface"
            />
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              <MetricDotCard
                value="100%"
                label="Cited customer AI replies"
                detail="Hard retrieval gating and post-LLM citation checks block ungrounded replies from ever reaching customers."
                fillRatio={1}
              />
              <MetricDotCard
                value="14"
                label="Live AI eval suites"
                detail="Every workspace channel passes deterministic guardrail replay before unlocking automated responses."
                fillRatio={0.85}
              />
              <MetricDotCard
                value="RLS"
                label="Database tenant boundaries"
                detail="PostgreSQL Row-Level Security scopes every conversation, article, and embedding to a single workspace."
                fillRatio={1}
              />
            </div>
          </div>
        </section>

        <section className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="DEPLOYMENT DIRECTORY"
              right={`${customerStories.length} BLUEPRINTS`}
            />
            <div className="mt-8">
              <CustomerDirectory stories={customerStories} />
            </div>

            <FrameMarked tone="default" className="mt-12 p-6 md:p-8">
              <p className="eyebrow-mono text-foreground">TRANSPARENCY NOTE</p>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                Every blueprint above is explicitly labeled as either{" "}
                <strong className="font-medium text-foreground">
                  Customer Zero
                </strong>{" "}
                (our own live internal deployment) or a{" "}
                <strong className="font-medium text-foreground">
                  Reference Architecture
                </strong>{" "}
                (a verified rollout pattern built strictly on shipped features).
                We will only add third-party customer logos once those customers
                explicitly publish and approve their stories.
              </p>
            </FrameMarked>
          </div>
        </section>

        <PageFaqSection
          title="Architecture & story FAQs"
          description="How we document real deployments and partner with production teams."
          items={faqs}
        />

        <EditorialCta
          eyebrow="DEPLOY YOUR OWN WORKSPACE"
          title={`Want to map ${name} to your exact support stack?`}
          description="Start a 14-day free trial with unlimited BYOK AI or work with our engineering team on a guided Launch or Scale deployment."
          primaryCta={{
            href: "/deployment-services",
            label: "Explore deployment services",
          }}
          secondaryCta={{ href: "/blueprint", label: "Read the AI Blueprint" }}
        />
      </main>
      <Footer />
    </>
  );
}
