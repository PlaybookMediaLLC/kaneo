import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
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
import { emailCapabilities, emailFaqs } from "@/lib/channels";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Email Support & Connected Mailboxes",
  description: `Two-way Gmail, Microsoft 365, and IMAP/SMTP mailboxes, inbound forwarding MIME parsing with quoted-reply stripping and SPF/DKIM verification, custom DKIM sending domains, sync health alerts, and grounded AI email replies in ${name}.`,
  alternates: { canonical: "/channels/email" },
});

const pipelineSteps = [
  {
    step: "01",
    label: "INGESTION",
    title: "Connected Mailbox or Inbound Forwarding",
    detail:
      "Gmail OAuth, Microsoft 365 OAuth, IMAP/SMTP two-way sync, or forwarded support aliases.",
  },
  {
    step: "02",
    label: "MIME PARSER",
    title: "Clean Thread Extraction & SPF/DKIM Check",
    detail:
      "Strips quoted reply chains, preserves inline media and attachments, and validates sender SPF/DKIM headers.",
  },
  {
    step: "03",
    label: "INBOX & AI",
    title: "Shared Queue, Copilot & Grounded AI Replies",
    detail:
      "Assign teammates, avoid collisions, review AI drafts in draft mode, or auto-reply after passing the eval gate.",
  },
  {
    step: "04",
    label: "DELIVERY",
    title: "Custom DKIM Sending Domain",
    detail:
      "Replies ship signed from your own domain with continuous sync health monitoring.",
  },
];

export default function EmailChannelPage() {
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
          eyebrow="EMAIL SUPPORT CHANNEL"
          title="Two-way email support with custom DKIM and grounded AI"
          highlight="Two-way email support"
          description={`Connect Gmail, Microsoft 365, or IMAP/SMTP mailboxes directly, or forward aliases into our MIME parser — with quoted-reply stripping, SPF/DKIM checks, custom DKIM sending domains, sync health alerts, and grounded AI drafts.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{
            href: "/ai-engine",
            label: "See AI email guardrails",
          }}
          badges={[
            "Gmail, Microsoft 365 & IMAP/SMTP",
            "Inbound MIME parser + SPF/DKIM",
            "Custom DKIM sending domains",
            "Sync health alerts",
          ]}
          visual={
            <FrameMarked tone="surface" className="p-6 md:p-7">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="eyebrow-mono text-foreground">
                  EMAIL PIPELINE
                </span>
                <span className="eyebrow-mono">TWO-WAY + MIME</span>
              </div>
              <ol className="mt-4 space-y-2.5">
                {pipelineSteps.map((item) => (
                  <li
                    key={item.step}
                    className="border border-border bg-background p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-foreground">
                        {item.step} · {item.title}
                      </span>
                      <span className="eyebrow-mono shrink-0">
                        {item.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {item.detail}
                    </p>
                  </li>
                ))}
              </ol>
            </FrameMarked>
          }
        />

        <section className="border-b border-border py-14 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="BUILT FOR DELIVERABILITY & CLARITY"
              right={`${name.toUpperCase()} EMAIL`}
              accent
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricDotCard
                value="3"
                label="Native mailbox protocols"
                detail="Gmail OAuth, Microsoft 365 OAuth, and standard IMAP/SMTP two-way sync."
                fillRatio={0.85}
              />
              <MetricDotCard
                value="SPF/DKIM"
                label="Inbound & outbound auth"
                detail="Verifies inbound SPF/DKIM headers and signs outbound mail on custom domains."
                fillRatio={1}
              />
              <MetricDotCard
                value="2 modes"
                label="Shared & personal mailboxes"
                detail="Run collaborative team queues alongside individual teammate addresses."
                fillRatio={0.75}
              />
              <MetricDotCard
                value="Draft → Auto"
                label="Safe AI email rollout"
                detail="Review isolated AI email drafts first; unlock auto replies after passing evals."
                fillRatio={0.9}
              />
            </div>
          </div>
        </section>

        <section
          aria-labelledby="email-features-heading"
          className="py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="EMAIL CAPABILITIES"
              right="INGESTION TO DELIVERY"
              accent
            />
            <SectionSplitHeading
              id="email-features-heading"
              className="mt-6"
              lead="Clean threads in, verified DKIM mail out,"
              accent="without leaving your shared inbox"
            />

            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {emailCapabilities.map((item) => (
                <FrameMarked
                  key={item.title}
                  tone="default"
                  className="p-6 md:p-7"
                >
                  <p className="eyebrow-mono">{item.eyebrow}</p>
                  <h3 className="mt-3 text-lg font-medium text-foreground">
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

        <PageFaqSection
          title="Email Channel FAQs"
          description="Mailbox sync, MIME parsing, custom DKIM domains, and AI email replies."
          items={emailFaqs}
        />

        <EditorialCta
          eyebrow="CONNECT YOUR SUPPORT MAILBOX"
          title="Bring support@yourdomain.com into one shared queue"
          description="Connect Gmail, Microsoft 365, IMAP/SMTP, or inbound forwarding in minutes with custom DKIM signing and grounded AI drafts."
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/channels", label: "Compare all channels" }}
        />
      </main>
      <Footer />
    </>
  );
}
