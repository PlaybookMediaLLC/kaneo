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
import { JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { socialCapabilities, socialFaqs } from "@/lib/channels";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;
const siteUrl = brand.publicUrl.replace(/\/$/, "");

export const metadata: Metadata = withSocialMetadata({
  title:
    "Social & SMS Channels (WhatsApp, Instagram, Messenger, Discord & SMS)",
  description: `Unified WhatsApp Business, Instagram DM, Facebook Messenger, Discord (Ed25519 verified), and Twilio SMS channels in ${name} with omnichannel inbox threading, sealed integrations.secrets credentials, SSRF-allowlisted outbound delivery, and per-channel off | draft | auto AI guardrails.`,
  alternates: { canonical: "/channels/social" },
});

const socialNetworks = [
  {
    step: "01",
    label: "META GRAPH",
    title: "WhatsApp Business, Instagram DM & Facebook Messenger",
    detail:
      "Signed Meta webhook ingress (/api/quills-public/signed/channels/meta/{integrationId}/webhook) with SSRF-allowlisted replies strictly to graph.facebook.com.",
  },
  {
    step: "02",
    label: "ED25519 VERIFIED",
    title: "Discord Interactions",
    detail:
      "Cryptographic Ed25519 verification on /api/quills-public/signed/channels/discord/{integrationId}/interactions with outbound delivery allowlisted to discord.com.",
  },
  {
    step: "03",
    label: "TWILIO SMS",
    title: "Two-Way SMS Messaging",
    detail:
      "HMAC-SHA1 X-Twilio-Signature verified SMS ingress (/api/quills-public/signed/channels/twilio-sms/{integrationId}/webhook) and allowlisted dispatch to api.twilio.com.",
  },
  {
    step: "04",
    label: "AI GUARDRAILS",
    title: "Unified Inbox & Per-Channel off | draft | auto",
    detail:
      "Threads merge onto one Customer Directory profile; each channel runs off, isolated draft, or eval-gated auto replies independently.",
  },
];

const socialBreadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
    {
      "@type": "ListItem",
      position: 2,
      name: "Channels",
      item: `${siteUrl}/channels`,
    },
    {
      "@type": "ListItem",
      position: 3,
      name: "Social & SMS",
      item: `${siteUrl}/channels/social`,
    },
  ],
};

export default function SocialChannelPage() {
  return (
    <>
      <JsonLd data={socialBreadcrumbLd} />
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
          eyebrow="SOCIAL & SMS CHANNELS"
          title="WhatsApp, Instagram, Messenger, Discord, and SMS in one inbox"
          highlight="in one inbox"
          description={`Connect WhatsApp Business, Instagram DM, Facebook Messenger, Ed25519-verified Discord interactions, and Twilio SMS directly to your shared inbox — secured with sealed credentials in integrations.secrets, SSRF-allowlisted outbound delivery, and per-channel off | draft | auto AI guardrails.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{
            href: "/product/testing",
            label: "Inspect AI safety gates",
          }}
          badges={[
            "WhatsApp · Instagram · Messenger",
            "Discord (Ed25519) & Twilio SMS",
            "Sealed credentials + SSRF allowlist",
            "Per-channel off | draft | auto",
          ]}
          visual={
            <FrameMarked tone="surface" className="p-6 md:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <span className="eyebrow-mono text-foreground">
                  OMNICHANNEL MESSAGING
                </span>
                <span className="eyebrow-mono">5 SHIPPED NETWORKS</span>
              </div>
              <ol className="mt-4 space-y-2.5">
                {socialNetworks.map((item) => (
                  <li
                    key={item.step}
                    className="min-w-0 border border-border bg-background p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs text-foreground">
                        {item.step} · {item.title}
                      </span>
                      <span className="eyebrow-mono shrink-0">
                        {item.label}
                      </span>
                    </div>
                    <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-muted-foreground">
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
              left="SECURITY-FIRST OMNICHANNEL"
              right={`${name.toUpperCase()} MESSAGING`}
              accent
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricDotCard
                value="5"
                label="Social & SMS networks"
                detail="WhatsApp Business, Instagram DM, Facebook Messenger, Discord, and Twilio SMS."
                fillRatio={0.9}
              />
              <MetricDotCard
                value="3 hosts"
                label="SSRF outbound allowlist"
                detail="Outbound requests restricted strictly to graph.facebook.com, api.twilio.com, and discord.com."
                fillRatio={1}
              />
              <MetricDotCard
                value="Ed25519"
                label="Signed webhook checks"
                detail="Discord Ed25519, Meta HMAC, and Twilio HMAC-SHA1 verification on ingress."
                fillRatio={0.95}
              />
              <MetricDotCard
                value="3 modes"
                label="Independent AI rollout"
                detail="Configure off, draft, or eval-gated auto mode per messaging channel."
                fillRatio={0.85}
              />
            </div>
          </div>
        </section>

        <section
          aria-labelledby="social-features-heading"
          className="py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="MESSAGING CAPABILITIES"
              right="INGESTION TO DELIVERY"
              accent
            />
            <SectionSplitHeading
              id="social-features-heading"
              className="mt-6"
              lead="Every messaging thread in one queue,"
              accent="protected by sealed secrets and allowlists"
            />

            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {socialCapabilities.map((item) => (
                <FrameMarked
                  key={item.title}
                  tone="default"
                  className="p-6 md:p-7"
                >
                  <p className="eyebrow-mono">{item.eyebrow}</p>
                  <h3 className="mt-3 text-lg font-medium text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 break-words [overflow-wrap:anywhere] text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-stone-50 py-14 dark:bg-ink-900 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="PROVIDER ALLOWLIST & SECRETS"
              right="/channels/messaging"
            />
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                {
                  eyebrow: "META PLATFORMS",
                  host: "graph.facebook.com",
                  body: "Handles WhatsApp Business, Instagram DM, and Facebook Messenger with sealed access tokens and HMAC webhook validation.",
                },
                {
                  eyebrow: "TWILIO SMS",
                  host: "api.twilio.com",
                  body: "Verifies inbound X-Twilio-Signature headers and sends replies exclusively through api.twilio.com using sealed account credentials.",
                },
                {
                  eyebrow: "DISCORD",
                  host: "discord.com",
                  body: "Verifies Ed25519 interaction signatures against your sealed Discord public key and dispatches follow-ups strictly to discord.com.",
                },
              ].map((card) => (
                <div
                  key={card.host}
                  className="min-w-0 border border-border bg-background p-6"
                >
                  <p className="eyebrow-mono">{card.eyebrow}</p>
                  <p className="mt-2.5 font-mono text-xs font-medium text-foreground">
                    Allowlisted host: {card.host}
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                    {card.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <PageFaqSection
          title="Social & SMS Channel FAQs"
          description="Supported networks, webhook verification, sealed secrets, SSRF protection, and AI rollout."
          items={socialFaqs}
        />

        <EditorialCta
          eyebrow="UNIFY SOCIAL & SMS"
          title="Bring WhatsApp, Instagram, Messenger, Discord, and SMS into one workspace"
          description="Connect every customer messaging channel under one shared inbox, one knowledge base, and one deterministic AI guardrail engine."
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/channels", label: "Compare all channels" }}
        />
      </main>
      <Footer />
    </>
  );
}
