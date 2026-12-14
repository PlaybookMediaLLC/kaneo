import { brand } from "@kaneo/branding";
import { ArrowRight, CalendarDays, Mail } from "lucide-react";
import type { Metadata } from "next";
import { DemoSandbox } from "@/components/demo/demo-sandbox";
import {
  EditorialHero,
  FrameMarked,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { CopyButton } from "@/components/landing/copy-button";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { SectionNav } from "@/components/landing/section-nav";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";
import { companyNav } from "@/lib/section-navs";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Interactive demos & walkthroughs",
  description: `Try ${name} across Widget, Email, Portal, and GitHub workflows, explore product walkthroughs, or book a live session with our team.`,
  alternates: { canonical: "/demo" },
});

// A prefilled email works with any mail setup, including webmail, and needs no form backend.
const body = [
  "Team size:",
  "What we use today:",
  "What we'd like to see:",
].join("\n\n");
const mailto = `mailto:${brand.supportEmail}?subject=${encodeURIComponent("Demo request")}&body=${encodeURIComponent(body)}`;

// A booking page (Cal.com or similar), set per build. Unset: email is the only way in.
const bookingUrl = process.env.NEXT_PUBLIC_BOOKING_URL;

const walkthroughs = [
  {
    index: "01",
    tag: "AI AGENT",
    title: "AI Customer Agent & Guardrails",
    duration: "3 min walkthrough",
    body: "Audience-scoped retrieval, hard retrieval gating, quote-only citations, decline topics, and mandatory pre-auto eval runs.",
    href: "/capabilities",
    cta: "Explore AI capabilities",
  },
  {
    index: "02",
    tag: "INBOX & COPILOT",
    title: "Unified Inbox & Teammate Copilot",
    duration: "4 min walkthrough",
    body: "Chat, email, portal, and GitHub issues in one queue with collision warnings, private notes, AI summaries, and draft suggestions.",
    href: "/product/inbox",
    cta: "Explore shared inbox",
  },
  {
    index: "03",
    tag: "FEEDBACK LOOP",
    title: "Feedback → Roadmap → Changelog",
    duration: "3 min walkthrough",
    body: "How Autopilot spots requests in support threads, merges duplicate votes, links engineering tasks, and notifies customers on release.",
    href: "/product/roadmap-changelog",
    cta: "Explore the loop",
  },
  {
    index: "04",
    tag: "DEVELOPER PLATFORM",
    title: "REST API, Remote MCP & Widget SDKs",
    duration: "4 min walkthrough",
    body: "960+ OpenAPI endpoints, 22+ MCP server tools, remote MCP tool approvals, web widget embeds, and 4 native mobile SDKs.",
    href: "/api-reference",
    cta: "Inspect API reference",
  },
];

const topics = [
  "A walkthrough of the inbox, AI assistant and feedback boards",
  "A quote for Enterprise: your own instance, domain and SSO",
  "Help moving over from the tool you use today",
];

const demoFaqs = [
  {
    question: "Can I test the real product before talking to sales?",
    answer: `Yes. Every Starter, Growth, and Business plan starts with a 14-day free trial and requires no credit card. You can connect your knowledge sources and test AI replies safely in Draft mode before going live.`,
  },
  {
    question: "What happens on a live walkthrough with your team?",
    answer:
      "We review your current support channels, ticket volume, and feedback workflow, walk through how guardrails and eval gates fit your policies, and outline migration steps from tools like Intercom, Zendesk, or Help Scout.",
  },
  {
    question:
      "Can we test with our own OpenAI or Anthropic key during the trial?",
    answer:
      "Yes. Bring-your-own-key (BYOK) works on every plan, and replies made with your own provider key are unlimited and not counted against monthly plan allowances.",
  },
  {
    question: "Do you offer dedicated EU hosting and SSO demos for Enterprise?",
    answer:
      "Yes. Enterprise includes a dedicated single-tenant instance with its own database hosted in the EU, custom domain support, daily restore-tested backups, and OAuth SSO with back-channel logout.",
  },
];

export default function DemoPage() {
  return (
    <>
      <Navbar />
      <SectionNav {...companyNav} current="/demo" />
      <main className="min-h-screen overflow-x-clip bg-background text-foreground">
        <EditorialHero
          eyebrow="INTERACTIVE DEMOS"
          title={`See ${name} resolve tickets and ship feedback`}
          highlight="ship feedback"
          description="Pick any channel and workflow below to inspect grounded AI replies, guardrail checks, and product-loop automation — then try it free or talk to our team."
          primaryCta={{ href: "#sandbox", label: "Try interactive preview" }}
          secondaryCta={{ href: "#talk", label: "Book or email us" }}
          badges={[
            "Widget, Email, Portal & GitHub",
            "No signup required to preview",
            "14-day free trial ready",
          ]}
        />

        <section id="sandbox" className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="INTERACTIVE SANDBOX"
              right="4 CHANNELS × 4 USE CASES"
              accent
            />
            <SectionSplitHeading
              lead="Pick a channel and use case"
              accent="to trace every guardrail and workflow step"
              className="mt-6"
            />
            <div className="mt-10">
              <DemoSandbox />
            </div>
          </div>
        </section>

        <section
          aria-labelledby="walkthroughs-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow left="GUIDED WALKTHROUGHS" right="CORE WORKFLOWS" />
            <SectionSplitHeading
              id="walkthroughs-title"
              lead="Deep dives into every part of the workspace"
              className="mt-6"
            />
            <div className="mt-10 grid gap-4 md:grid-cols-2">
              {walkthroughs.map((item) => (
                <FrameMarked
                  key={item.index}
                  tone="surface"
                  className="flex flex-col justify-between p-6 md:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="eyebrow-mono">
                        {item.index} · {item.tag}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {item.duration}
                      </span>
                    </div>
                    <h3 className="mt-4 text-xl font-normal text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {item.body}
                    </p>
                  </div>
                  <div className="mt-6 border-t border-border pt-4">
                    <a
                      href={item.href}
                      className="link-quiet inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
                    >
                      {item.cta}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section
          id="talk"
          aria-labelledby="talk-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="CHOOSE YOUR NEXT STEP"
              right="SELF-SERVE OR LIVE SESSION"
              accent
            />
            <h2
              id="talk-title"
              className="mt-6 text-display-sm md:text-display-lg"
            >
              Start yourself, or walk through it with us
            </h2>
            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              <FrameMarked
                tone="surface"
                className="flex flex-col justify-between p-6 md:p-8"
              >
                <div>
                  <span className="eyebrow-mono">SELF-SERVE</span>
                  <h3 className="mt-3 text-display-sm">
                    Start your 14-day free trial
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                    Launch a workspace in minutes with no credit card required.
                    Import help center docs, test the AI agent in Draft mode,
                    and invite your whole team.
                  </p>
                  <ul className="mt-6 space-y-2 text-sm text-muted-foreground">
                    <li>
                      • Full inbox, AI agent, help center, feedback, and
                      projects
                    </li>
                    <li>• Unlimited teammates on Growth and up</li>
                    <li>• Connect your own OpenAI or Anthropic key (BYOK)</li>
                  </ul>
                </div>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Button
                    size="lg"
                    className={`rounded-none px-6 ${track("Start free", "demo-trial")}`}
                    render={<a href={links.signUp} />}
                  >
                    Start 14-day free trial
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="rounded-none px-6"
                    render={<a href="/roi-calculator" />}
                  >
                    Estimate ROI
                  </Button>
                </div>
              </FrameMarked>

              <FrameMarked
                tone="signal"
                className="flex flex-col justify-between p-6 md:p-8"
              >
                <div>
                  <span className="eyebrow-mono">LIVE WALKTHROUGH</span>
                  <h3 className="mt-3 text-display-sm">
                    See it with your own workflow
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                    {bookingUrl
                      ? "Book a call directly, or email us about your team and we'll reply with a tailored walkthrough."
                      : "Tell us about your team and we'll reply by email with a tailored walkthrough."}
                  </p>
                  <ul className="mt-5 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                    {topics.map((topic) => (
                      <li key={topic}>{topic}</li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  {bookingUrl && (
                    <Button
                      size="lg"
                      className={`h-11 w-full gap-2 rounded-none ${track("Talk to us", "demo-booking")}`}
                      render={<a href={bookingUrl} />}
                    >
                      <CalendarDays className="size-4" aria-hidden="true" />
                      Book a call
                    </Button>
                  )}
                  <Button
                    size="lg"
                    variant={bookingUrl ? "outline" : "default"}
                    className={`${bookingUrl ? "mt-3" : ""} h-11 w-full gap-2 rounded-none ${track("Talk to us", "demo-email")}`}
                    render={<a href={mailto} />}
                  >
                    <Mail className="size-4" aria-hidden="true" />
                    Email us
                  </Button>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-border bg-background px-3 py-2">
                    <span className="font-mono text-xs font-medium text-foreground">
                      {brand.supportEmail}
                    </span>
                    <CopyButton
                      text={brand.supportEmail}
                      label="Copy address"
                    />
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Need an Enterprise quote or custom security review?{" "}
                    <a
                      href="/contact-sales"
                      className="link-quiet text-foreground"
                    >
                      Use the structured sales intake
                    </a>
                    .
                  </p>
                </div>
              </FrameMarked>
            </div>
          </div>
        </section>

        <PageFaqSection
          title="Demo FAQs"
          description="Quick answers before you book a walkthrough or start a trial."
          items={demoFaqs}
        />
      </main>
      <Footer />
    </>
  );
}
