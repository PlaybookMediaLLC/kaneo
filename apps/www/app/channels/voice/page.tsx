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
import { voiceCapabilities, voiceFaqs } from "@/lib/channels";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;
const siteUrl = brand.publicUrl.replace(/\/$/, "");

export const metadata: Metadata = withSocialMetadata({
  title: "Voice AI Channel (Twilio, SIP & WebRTC)",
  description: `Grounded Voice AI support over Twilio, SIP, and WebRTC in ${name}: HMAC-SHA1 X-Twilio-Signature verification, XML-escaped TwiML turns with audience-scoped public retrieval, evaluateRetrievalGate, quote_only / always_handoff decline policies, explicit human-request escalation, source citations, unified inbox call transcripts, WebRTC session tokens, and 1-click human handoff.`,
  alternates: { canonical: "/channels/voice" },
});

const voicePipelineSteps = [
  {
    step: "01",
    label: "VERIFIED INGRESS",
    title: "Twilio Webhook, SIP Trunk, or WebRTC Token",
    detail:
      "Validates HMAC-SHA1 X-Twilio-Signature against sealed workspace secrets or mints scoped WebRTC session tokens.",
  },
  {
    step: "02",
    label: "RETRIEVAL & DECLINE GATE",
    title: "Public Retrieval Gate, Decline Topics & Citations",
    detail:
      "Runs audience-scoped public retrieval through evaluateRetrievalGate, enforces quote_only / always_handoff decline-topic policies and explicit human-request escalation, and attaches source citations.",
  },
  {
    step: "03",
    label: "SAFE TWIML TURN",
    title: "XML-Escaped Voice Response & Live Transcript",
    detail:
      "Returns strictly XML-escaped TwiML turns while persisting every spoken utterance directly into your unified inbox conversation.",
  },
  {
    step: "04",
    label: "HUMAN ESCALATION",
    title: "1-Click Human Handoff with Context Note",
    detail:
      "Transfers smoothly to a teammate with a structured private note detailing caller intent, attempted steps, and consulted sources.",
  },
];

const voiceBreadcrumbLd = {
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
      name: "Voice AI",
      item: `${siteUrl}/channels/voice`,
    },
  ],
};

export default function VoiceChannelPage() {
  return (
    <>
      <JsonLd data={voiceBreadcrumbLd} />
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
          eyebrow="VOICE AI CHANNEL · TWILIO, SIP & WEBRTC"
          title="Grounded Voice AI built directly into your shared inbox"
          highlight="Grounded Voice AI"
          description={`Answer phone, SIP, and in-browser WebRTC calls with audience-scoped public retrieval, evaluateRetrievalGate, quote_only / always_handoff decline-topic policies, explicit human-request escalation, and source citations — paired with HMAC-SHA1 X-Twilio-Signature verification, XML-escaped TwiML turns, unified inbox call transcripts, and 1-click human handoff.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{
            href: "/ai-engine",
            label: "Inspect the 7-stage AI Engine",
          }}
          badges={[
            "Twilio, SIP & WebRTC",
            "HMAC-SHA1 X-Twilio-Signature",
            "XML-escaped TwiML turns",
            "Unified inbox transcripts & 1-click handoff",
          ]}
          visual={
            <FrameMarked tone="surface" className="p-6 md:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <span className="eyebrow-mono text-foreground">
                  VOICE TURN PIPELINE
                </span>
                <span className="eyebrow-mono">TWILIO · SIP · WEBRTC</span>
              </div>
              <ol className="mt-4 space-y-2.5">
                {voicePipelineSteps.map((item) => (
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
                    <p className="mt-1.5 break-words text-xs leading-relaxed text-muted-foreground">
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
              left="BUILT FOR REAL TELEPHONY & SAFETY"
              right={`${name.toUpperCase()} VOICE`}
              accent
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricDotCard
                value="3"
                label="Voice transports supported"
                detail="Twilio Voice webhooks, SIP forwarding, and browser/app WebRTC sessions."
                fillRatio={0.85}
              />
              <MetricDotCard
                value="HMAC-SHA1"
                label="X-Twilio-Signature check"
                detail="Every inbound Twilio turn is cryptographically verified against sealed secrets."
                fillRatio={1}
              />
              <MetricDotCard
                value="100%"
                label="Inbox transcript capture"
                detail="Every voice session and turn persists inside your shared inbox & customer profile."
                fillRatio={0.95}
              />
              <MetricDotCard
                value="1-Click"
                label="Warm human handoff"
                detail="Instant escalation via API or inbox UI with structured private context notes."
                fillRatio={0.9}
              />
            </div>
          </div>
        </section>

        <section
          aria-labelledby="voice-features-heading"
          className="py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="VOICE CAPABILITIES"
              right="TWILIO · SIP · WEBRTC"
              accent
            />
            <SectionSplitHeading
              id="voice-features-heading"
              className="mt-6"
              lead="Verified telephony in, grounded TwiML out,"
              accent="and every transcript in your shared inbox"
            />

            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {voiceCapabilities.map((item) => (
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
              left="API & SECURITY BOUNDARIES"
              right="/channels/voice/*"
            />
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                {
                  eyebrow: "CONFIGURATION",
                  endpoint: "GET / PUT /channels/voice/config",
                  body: "Seal authToken and apiKey credentials inside integrations.secrets (never echoed back in responses), while storing non-secret SIP, greeting, and handoff settings in integrations.config.",
                },
                {
                  eyebrow: "WEBRTC & SESSIONS",
                  endpoint: "POST /channels/voice/webrtc-token",
                  body: "Mint short-lived WebRTC session tokens on the server and inspect live or completed call sessions via GET /channels/voice/sessions.",
                },
                {
                  eyebrow: "HANDOFF & TRANSCRIPTS",
                  endpoint: "POST /channels/voice/sessions/{sessionId}/handoff",
                  body: "Trigger 1-click human handoff mid-call while every transcript turn stays attached to the unified Customer Directory thread.",
                },
              ].map((card) => (
                <div
                  key={card.endpoint}
                  className="min-w-0 border border-border bg-background p-6"
                >
                  <p className="eyebrow-mono">{card.eyebrow}</p>
                  <p className="mt-2.5 break-all font-mono text-xs font-medium text-foreground">
                    {card.endpoint}
                  </p>
                  <p className="mt-2.5 break-words text-sm leading-relaxed text-muted-foreground">
                    {card.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <PageFaqSection
          title="Voice AI Channel FAQs"
          description="Twilio signatures, XML-escaped TwiML, WebRTC tokens, transcripts, and handoff."
          items={voiceFaqs}
        />

        <EditorialCta
          eyebrow="LAUNCH VOICE AI SAFELY"
          title="Connect Twilio, SIP, or WebRTC to your shared inbox"
          description="Bring phone and browser calls under the exact same knowledge base, eval gate, and human handoff workflow as chat and email."
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/channels", label: "Compare all channels" }}
        />
      </main>
      <Footer />
    </>
  );
}
