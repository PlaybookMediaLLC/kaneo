import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import {
  EditorialCta,
  EditorialHero,
  PageFaqSection,
  SectionEyebrow,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { UpdatesFeed } from "@/components/updates/updates-feed";
import { withSocialMetadata } from "@/lib/metadata";
import { productUpdates } from "@/lib/updates";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Product Updates & Shipped Milestones",
  description: `Every major shipped milestone across ${name}: grounded AI customer agent guardrails, pre-auto eval gates, remote MCP connectors, connected mailboxes, native mobile SDKs, multi-brand portals, and OpenAPI tooling.`,
  alternates: { canonical: "/updates" },
});

const faqs = [
  {
    question: "Are all milestones listed here already shipped?",
    answer: `Yes. Every release note on this page documents verified, shipped capabilities running in ${name} — never speculative roadmap promises.`,
  },
  {
    question: "How do teams stay notified about new releases?",
    answer: `Inside ${name}, changelog releases automatically notify linked requesters and subscribers. You can also inspect the full OpenAPI surface at /api-reference or read deep engineering write-ups in /research.`,
  },
];

export default function UpdatesPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="PRODUCT UPDATES · SHIPPED MILESTONES"
          title={`What we have shipped across ${name}`}
          highlight="shipped"
          description="Chronological release notes across our grounded AI customer agent, deterministic eval harness, remote MCP connectors, omnichannel inbox, native mobile SDKs, and multi-brand portals."
          primaryCta={{ href: "/research", label: "Read technical research" }}
          secondaryCta={{
            href: "/api-reference",
            label: "Explore OpenAPI reference",
          }}
          badges={[
            `${productUpdates.length} major platform milestones`,
            "Filterable by product area",
            "100% backed by shipped code",
          ]}
        />

        <section className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="RELEASE LOG"
              right={`${productUpdates.length} SHIPPED RELEASES`}
              accent
            />
            <div className="mt-8">
              <UpdatesFeed updates={productUpdates} />
            </div>
          </div>
        </section>

        <PageFaqSection title="Product update FAQs" items={faqs} />

        <EditorialCta
          eyebrow="TRY THE LATEST RELEASES"
          title={`Start building on ${name} today`}
          description="Every workspace starts with a 14-day free trial, full API & MCP access, and unlimited BYOK AI replies."
          primaryCta={{ href: "/pricing", label: "See pricing" }}
          secondaryCta={{ href: "/demo", label: "View demo" }}
        />
      </main>
      <Footer />
    </>
  );
}
