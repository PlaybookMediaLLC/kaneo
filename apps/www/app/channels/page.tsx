import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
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
import {
  channelsHubFaqs,
  supportedChannels,
  unsupportedChannelsNotice,
} from "@/lib/channels";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Support Channels",
  description: `Connect Web Chat & Embeddable Widget, two-way Email & Connected Mailboxes, Customer Portal, Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Facebook Messenger, Discord, Twilio SMS, Slack Q&A, bidirectional GitHub Issues Inbox, and 4 Native Mobile SDKs into one ${name} inbox and grounded AI agent.`,
  alternates: { canonical: "/channels" },
});

const sharedLayerPoints = [
  {
    eyebrow: "UNIFIED CUSTOMER CONTEXT",
    title: "Every channel resolves to one contact record",
    body: "Verified widget JWTs, email threads, portal accounts, and GitHub reporters link into a single Customer Directory profile alongside past conversations, votes, and company context.",
  },
  {
    eyebrow: "PER-CHANNEL AI MODES",
    title: "Independent off, draft, and auto rollout",
    body: "Run auto replies on your widget while keeping email in isolated draft review — with every channel protected by the mandatory pre-auto guardrail eval gate.",
  },
  {
    eyebrow: "FEEDBACK & PROJECT LOOP",
    title: "Turn any channel thread into shipped work",
    body: "Link chat, email, portal, or GitHub conversations straight to Feedback posts and Project tasks so requesters hear automatically when a verified release ships.",
  },
];

export default function ChannelsHubPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="OMNICHANNEL SUPPORT & AI"
          title="One inbox and AI agent across every channel you ship"
          highlight="every channel you ship"
          description={`Unify Web Chat, two-way Email, Customer Portal, Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Messenger, Discord, SMS, Slack Q&A, bidirectional GitHub Issues, and Native Mobile SDKs inside one workspace — sharing one knowledge base, one guardrail pipeline, and one product feedback loop.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{
            href: "/channels/live-chat",
            label: "Explore Live Chat",
          }}
          badges={[
            "Web Widget + 4 Mobile SDKs",
            "Voice AI (Twilio, SIP, WebRTC)",
            "WhatsApp, IG, Messenger, Discord & SMS",
            "Two-way Email, Slack & GitHub",
          ]}
          visual={
            <FrameMarked tone="signal" className="p-6 md:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <span className="eyebrow-mono text-foreground">
                  NINE+ SHIPPED CHANNELS
                </span>
                <span className="eyebrow-mono">ONE SHARED INBOX</span>
              </div>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {supportedChannels.map((channel, index) => (
                  <li key={channel.id} className="min-w-0">
                    <a
                      href={channel.href}
                      className="flex min-w-0 items-center justify-between gap-2 border border-border bg-background px-3.5 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-foreground/40"
                    >
                      <span className="flex min-w-0 items-center gap-2.5 truncate">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          0{index + 1}
                        </span>
                        <span className="truncate">{channel.title}</span>
                      </span>
                      <ArrowRight
                        className="size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
                Converges into{" "}
                <span className="font-mono text-foreground">
                  Shared Inbox + 7-Stage AI Engine + Feedback/Projects
                </span>
              </div>
            </FrameMarked>
          }
        />

        <section className="border-b border-border py-14 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="CHANNEL COVERAGE"
              right={`${name.toUpperCase()} CHANNELS`}
              accent
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricDotCard
                value="9+"
                label="Shipped omnichannel surfaces"
                detail="Web Chat, Email, Portal, Voice AI, WhatsApp, IG, Messenger, Discord, SMS, Slack, GitHub, Mobile SDKs."
                fillRatio={0.95}
              />
              <MetricDotCard
                value="10+"
                label="Web & desktop widget adapters"
                detail="React, Next.js, Vue, Svelte, Solid, HTML, Web Components, Tauri, Electron."
                fillRatio={0.9}
              />
              <MetricDotCard
                value="4"
                label="Native mobile SDKs"
                detail="Dedicated Swift, Android (Kotlin), Flutter, and React Native packages."
                fillRatio={0.8}
              />
              <MetricDotCard
                value="13"
                label="Widget locales incl. RTL Arabic"
                detail="Localized customer experience out of the box with HS256 JWT identity."
                fillRatio={0.95}
              />
            </div>
          </div>
        </section>

        <section aria-labelledby="directory-heading" className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="SUPPORTED CHANNELS"
              right="SHIPPED TODAY"
              accent
            />
            <SectionSplitHeading
              id="directory-heading"
              className="mt-6"
              lead="Meet customers on web, email, voice, social,"
              accent="SMS, Slack, and GitHub without splitting teams"
            />

            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {supportedChannels.map((channel) => (
                <FrameMarked
                  key={channel.id}
                  tone="default"
                  className="flex flex-col justify-between p-6 md:p-7"
                >
                  <div className="min-w-0">
                    <p className="eyebrow-mono">{channel.eyebrow}</p>
                    <h3 className="mt-3 text-xl font-medium text-foreground">
                      {channel.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {channel.description}
                    </p>
                    <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                      {channel.highlights.map((highlight) => (
                        <li
                          key={highlight}
                          className="flex items-start gap-2.5"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-2 size-1.5 shrink-0 bg-foreground/55 dark:bg-signal"
                          />
                          <span>{highlight}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 border-t border-border pt-4">
                    <a
                      href={channel.href}
                      className="link-quiet inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
                    >
                      {channel.ctaLabel}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="shared-layer-heading"
          className="border-t border-border bg-stone-50 py-16 dark:bg-ink-900 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="SHARED INFRASTRUCTURE"
              right="ONE KNOWLEDGE GRAPH"
              accent
            />
            <SectionSplitHeading
              id="shared-layer-heading"
              className="mt-6"
              lead="Configure guardrails and knowledge once,"
              accent="enforce them on every channel"
              cta={{
                href: "/ai-engine",
                label: "Inspect the 7-stage AI Engine",
              }}
            />

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {sharedLayerPoints.map((point) => (
                <div
                  key={point.title}
                  className="border border-border bg-background p-6"
                >
                  <p className="eyebrow-mono">{point.eyebrow}</p>
                  <h3 className="mt-3 text-lg font-medium text-foreground">
                    {point.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {point.body}
                  </p>
                </div>
              ))}
            </div>

            <FrameMarked tone="default" className="mt-10 p-6 md:p-8">
              <div className="grid gap-6 md:grid-cols-[1.2fr_0.8fr] md:items-center">
                <div className="min-w-0">
                  <p className="eyebrow-mono text-foreground">
                    {unsupportedChannelsNotice.eyebrow}
                  </p>
                  <h3 className="mt-2 text-lg font-medium text-foreground">
                    {unsupportedChannelsNotice.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {unsupportedChannelsNotice.summary}
                  </p>
                </div>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {unsupportedChannelsNotice.unavailable.map((item) => (
                    <li
                      key={item}
                      className="border border-border bg-stone-50 px-3.5 py-2.5 font-mono text-xs text-muted-foreground dark:bg-ink-900"
                    >
                      Not supported: {item}
                    </li>
                  ))}
                </ul>
              </div>
            </FrameMarked>
          </div>
        </section>

        <PageFaqSection
          title="Channels FAQs"
          description={`What channels ${name} supports today and how they share AI and context.`}
          items={channelsHubFaqs}
        />

        <EditorialCta
          eyebrow="CONNECT YOUR FIRST CHANNEL"
          title="Start with the widget, email, voice, social, Slack, or GitHub in minutes"
          description="Every paid plan starts with a 14-day free trial and includes your shared inbox across all shipped channels."
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/demo", label: "View demo" }}
        />
      </main>
      <Footer />
    </>
  );
}
