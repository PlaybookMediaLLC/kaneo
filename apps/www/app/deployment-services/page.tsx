import { brand } from "@kaneo/branding";
import { Check } from "lucide-react";
import type { Metadata } from "next";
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
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Enterprise Deployment & Migration Services",
  description: `Guided Launch and Scale engagements for ${name}: Zendesk and Intercom migrations, custom Remote MCP connectors, deterministic AI eval suite setup, and dedicated EU Enterprise hosting.`,
  alternates: { canonical: "/deployment-services" },
});

const packages = [
  {
    tier: "ENGAGEMENT 01",
    name: "Launch",
    audience: "For Growth & Business teams migrating from a legacy helpdesk",
    duration: "2–3 weeks guided rollout",
    summary:
      "Hands-on onboarding with our engineering team to migrate your help center and feedback history, configure mailboxes and verified widgets, calibrate decline topics, and pass your first pre-auto eval gate.",
    tone: "surface" as const,
    deliverables: [
      "Zero-downtime Zendesk, Intercom, or CSV help center & feedback migration",
      "Custom domain DNS + DKIM sending domain verification",
      "Two-way Gmail, Microsoft 365, IMAP, GitHub, and Slack channel wiring",
      "Web messenger or native mobile SDK integration with HS256 JWT identity",
      "Initial decline topics, skills, and isolated draft-mode review calibration",
      "Mandatory pre-auto guardrail eval run verification & team handoff training",
    ],
  },
  {
    tier: "ENGAGEMENT 02",
    name: "Scale",
    audience: "For multi-brand & Enterprise deployments with custom systems",
    duration: "4–6 weeks technical architecture",
    summary:
      "End-to-end architecture and implementation for complex organizations needing custom Remote MCP connectors, dedicated EU hosting, OAuth SSO, multi-brand portals, and bespoke eval coverage.",
    tone: "signal" as const,
    deliverables: [
      "Everything in Launch, plus dedicated solutions engineering support",
      "Custom Remote MCP server design & per-tool approval policy hardening",
      "Multi-brand portal topology or isolated PostgreSQL RLS workspace layout",
      "Dedicated EU Enterprise instance provisioning & OAuth SSO w/ back-channel logout",
      "BYOK provider routing, spend caps, and custom AI evaluation scenario tuning",
      "SLA, macro, DAG automation workflow, and GDPR retention policy architecture",
    ],
  },
];

const workstreams = [
  {
    eyebrow: "MIGRATION",
    title: "Zendesk & Intercom import",
    body: "Migrate historical help center collections, feedback boards, and customer records cleanly with URL mapping and zero-downtime channel cutover.",
  },
  {
    eyebrow: "MCP ENGINEERING",
    title: "Custom Remote MCP connectors",
    body: "Connect internal billing, CRM, subscription, or logistics APIs via Remote MCP with strict lookup vs. single-use approval token policies.",
  },
  {
    eyebrow: "EVALUATIONS",
    title: "Eval suite & guardrail tuning",
    body: "Calibrate confidence floors, quote-only decline topics, skills, and live model comparisons before switching any channel to auto mode.",
  },
  {
    eyebrow: "INFRASTRUCTURE",
    title: "Dedicated EU Enterprise hosting",
    body: "Provision an isolated EU-hosted instance with OAuth SSO, back-channel logout, retention rules, and audit-ready security documentation.",
  },
];

const faqs = [
  {
    question: "Do we need Deployment Services to get started?",
    answer: `No. Every Starter, Growth, and Business workspace is self-serve with a 14-day free trial, built-in importers, and full documentation. Launch and Scale engagements are optional accelerators for teams with complex migrations, custom MCP integrations, or Enterprise EU requirements.`,
  },
  {
    question: "Can you migrate us from Zendesk or Intercom without downtime?",
    answer: `Yes. We import help center content and feedback history in parallel, run ${name} in isolated draft mode alongside your existing queue during validation, and switch mailbox/widget traffic only after your team signs off on eval results.`,
  },
  {
    question: "How are custom MCP connectors secured during deployment?",
    answer: `Read-only diagnostic lookups are separated from state-changing mutations. Sensitive write actions stay locked behind the ask policy, generating preview diffs and single-use approval tokens reviewed by authorized teammates.`,
  },
  {
    question: "Is dedicated EU hosting included in the Scale engagement?",
    answer: `Scale pairs with an Enterprise plan to provision and configure a dedicated EU-hosted instance alongside OAuth SSO with back-channel logout, retention controls, and audit logging.`,
  },
];

export default function DeploymentServicesPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="DEPLOYMENT & MIGRATION SERVICES"
          title="Go live safely with dedicated engineering guidance"
          highlight="safely"
          description={`Partner directly with ${name} engineers to migrate off Zendesk or Intercom, wire custom Remote MCP connectors, calibrate deterministic eval suites, and launch dedicated EU Enterprise instances.`}
          primaryCta={{
            href: "/contact-sales",
            label: "Scope your deployment",
          }}
          secondaryCta={{
            href: "/blueprint",
            label: "Read the rollout blueprint",
          }}
          badges={[
            "Launch (2–3 wks) & Scale (4–6 wks)",
            "Zero-downtime migration path",
            "Dedicated EU Enterprise option",
          ]}
        />

        <section className="border-b border-border py-14 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="DEPLOYMENT GUARANTEES"
              right="BUILT FOR ZERO-SURPRISE CUTOVERS"
              accent
            />
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              <MetricDotCard
                value="2–3 wks"
                label="Typical Launch timeline"
                detail="From Zendesk or Intercom import through verified draft review and passed pre-auto eval gate."
                fillRatio={0.75}
              />
              <MetricDotCard
                value="0"
                label="Untested auto-mode cutovers"
                detail="Every channel runs in isolated draft mode and clears deterministic guardrail evals before autonomous launch."
                fillRatio={1}
              />
              <MetricDotCard
                value="EU"
                label="Dedicated Enterprise residency"
                detail="Isolated single-tenant EU instances with OAuth SSO, back-channel logout, and GDPR retention controls."
                fillRatio={0.95}
              />
            </div>
          </div>
        </section>

        <section className="border-b border-border py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="ENGAGEMENT PACKAGES"
              right="LAUNCH VS. SCALE"
              accent
            />
            <SectionSplitHeading
              className="mt-6"
              lead="Two clear engagement frames"
              accent="matched to your stack complexity"
            />

            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              {packages.map((pkg) => (
                <FrameMarked
                  key={pkg.name}
                  tone={pkg.tone}
                  className="flex flex-col justify-between p-8 md:p-10"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="eyebrow-mono text-foreground">
                        {pkg.tier}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {pkg.duration}
                      </span>
                    </div>
                    <h3 className="mt-3 text-display-sm text-foreground">
                      {pkg.name}
                    </h3>
                    <p className="mt-1.5 text-sm font-medium text-foreground/80">
                      {pkg.audience}
                    </p>
                    <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                      {pkg.summary}
                    </p>

                    <ul className="mt-6 space-y-3 border-t border-border pt-6 text-sm text-foreground/90">
                      {pkg.deliverables.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check
                            className="mt-0.5 size-4 shrink-0 text-foreground"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8 border-t border-border pt-5">
                    <a
                      href="/contact-sales"
                      className="link-quiet text-sm font-medium text-foreground"
                    >
                      Request a {pkg.name} scope →
                    </a>
                  </div>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="CORE WORKSTREAMS"
              right="HANDS-ON IMPLEMENTATION"
            />
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {workstreams.map((item) => (
                <div
                  key={item.title}
                  className="border border-border bg-stone-50 p-6 dark:bg-ink-900"
                >
                  <p className="eyebrow-mono text-foreground">{item.eyebrow}</p>
                  <h3 className="mt-3 text-lg font-medium text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <PageFaqSection
          title="Deployment services FAQs"
          description="Timelines, zero-downtime cutovers, MCP security, and Enterprise EU hosting."
          items={faqs}
        />

        <EditorialCta
          eyebrow="PLAN YOUR MIGRATION"
          title={`Talk through your rollout with ${name} engineering`}
          description="Share your current helpdesk, monthly conversation volume, and target integrations — we will put together a concrete migration and eval plan."
          primaryCta={{ href: "/contact-sales", label: "Contact sales" }}
          secondaryCta={{ href: "/roi-calculator", label: "Estimate ROI" }}
        />
      </main>
      <Footer />
    </>
  );
}
