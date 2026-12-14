import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { slackCapabilities, slackFaqs } from "@/lib/channels";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Slack Q&A Agent & Alerts",
  description: `Answer teammate @mentions and DMs in Slack directly from verified ${name} workspace knowledge, route support notifications and feedback alerts, and secure every event with Slack OAuth and signing secret verification.`,
  alternates: { canonical: "/channels/slack" },
});

export default function SlackChannelPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <div className="border-b border-border py-3">
          <div className="container-site">
            <a
              href="/channels"
              className="link-quiet inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              All channels
            </a>
          </div>
        </div>

        <EditorialHero
          eyebrow="SLACK CHANNEL"
          title="Answer questions right in Slack from verified workspace knowledge"
          highlight="right in Slack"
          description={`Bring ${name}'s grounded AI agent and real-time support alerts into Slack. Teammates @mention the bot or send a DM for cited answers from Help Center docs and internal Snippets — secured by OAuth and signing secret verification.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/channels", label: "Explore all channels" }}
          badges={[
            "@mentions & DMs",
            "Public docs + team Snippets",
            "Support & feedback alerts",
            "OAuth + HMAC signing secret",
          ]}
          visual={
            <FrameMarked tone="signal" className="p-6 md:p-7">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="eyebrow-mono text-foreground">
                  #SUPPORT-TRIAGE · SLACK THREAD
                </span>
                <span className="eyebrow-mono">CITED ANSWER</span>
              </div>
              <div className="mt-4 space-y-3 text-sm">
                <div className="border border-border bg-background p-3.5">
                  <p className="font-mono text-[11px] text-muted-foreground">
                    @maya · 10:14 AM
                  </p>
                  <p className="mt-1 text-foreground">
                    @{name} What is our policy when a customer asks to rotate
                    their widget HS256 JWT secret without dropping active
                    sessions?
                  </p>
                </div>
                <div className="border border-foreground/30 bg-background p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[11px] text-foreground">
                      {name} Q&amp;A Agent · APP
                    </p>
                    <span className="font-mono text-[10px] uppercase text-muted-foreground">
                      2 sources verified
                    </span>
                  </div>
                  <p className="mt-1.5 text-muted-foreground">
                    Issue short-lived tokens signed with the new workspace
                    secret after rotating in Settings → Widget Security; active
                    sessions re-authenticate automatically on next token
                    refresh.
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2 font-mono text-[11px] text-foreground">
                    <span className="border border-border bg-stone-50 px-2 py-0.5 dark:bg-ink-900">
                      [1] Help Center: Widget Identity
                    </span>
                    <span className="border border-border bg-stone-50 px-2 py-0.5 dark:bg-ink-900">
                      [2] Team Snippet: Secret Rotation
                    </span>
                  </div>
                </div>
              </div>
            </FrameMarked>
          }
        />

        <section
          aria-labelledby="slack-features-heading"
          className="py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="SLACK CAPABILITIES"
              right="Q&A + ALERTS + SECURITY"
              accent
            />
            <SectionSplitHeading
              id="slack-features-heading"
              className="mt-6"
              lead="Grounded internal answers and live alerts,"
              accent="without leaving your team channels"
              description="Stop answering the same internal policy and troubleshooting questions over and over while keeping customer escalations visible where engineers work."
            />

            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {slackCapabilities.map((item) => (
                <FrameMarked
                  key={item.title}
                  tone="default"
                  className="p-6 md:p-8"
                >
                  <p className="eyebrow-mono">{item.eyebrow}</p>
                  <h3 className="mt-3 text-xl font-medium text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-stone-50 py-14 dark:bg-ink-900 md:py-20">
          <div className="container-site">
            <SectionEyebrow left="EVENT FLOW" right="VERIFIED END TO END" />
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                {
                  step: "01",
                  title: "Verify Slack signature",
                  body: "Every @mention or DM webhook is validated against your workspace Slack signing secret before entering the pipeline.",
                },
                {
                  step: "02",
                  title: "Hybrid team + public retrieval",
                  body: "Retrieves across Help Center, Docs, PDFs, Web Sources, and internal Snippets with hard retrieval gating enabled.",
                },
                {
                  step: "03",
                  title: "Post cited answer or decline cleanly",
                  body: "Returns inline citations in the Slack thread — or explicitly tells the teammate when no verified source exists.",
                },
              ].map((card) => (
                <div
                  key={card.step}
                  className="border border-border bg-background p-6"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    STEP {card.step}
                  </span>
                  <h3 className="mt-3 text-base font-medium text-foreground">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {card.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <PageFaqSection
          title="Slack Channel FAQs"
          description="How @mentions, DMs, alerts, and OAuth security work in Slack."
          items={slackFaqs}
        />

        <EditorialCta
          eyebrow="CONNECT SLACK IN MINUTES"
          title="Put verified workspace knowledge inside Slack"
          description="Install with Slack OAuth, choose your alert channels, and start answering @mentions and DMs with citations."
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/ai-engine", label: "Inspect the AI Engine" }}
        />
      </main>
      <Footer />
    </>
  );
}
