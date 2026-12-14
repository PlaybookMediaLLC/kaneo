import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { EditorialCta, EditorialHero } from "@/components/editorial";
import { GlossaryDirectory } from "@/components/glossary/glossary-directory";
import { Footer } from "@/components/landing/footer";
import { breadcrumbJsonLd, JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import {
  glossaryCategories,
  glossaryPath,
  glossaryTerms,
} from "@/lib/glossary";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "AI & Customer Support Glossary",
  description: `Plain-English A–Z definitions of ${glossaryTerms.length} customer support, AI agent architecture, evals, MCP, security, and product feedback terms.`,
  alternates: { canonical: "/glossary" },
});

export default function GlossaryPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name, path: "/" },
          { name: "Glossary", path: "/glossary" },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "DefinedTermSet",
          name: `${name} AI & Customer Support Glossary`,
          url: `${brand.publicUrl}/glossary`,
          description: `A–Z reference covering ${glossaryTerms.length} terms across AI customer agents, evals, guardrails, support operations, product feedback loops, and multi-tenant security.`,
          hasDefinedTerm: glossaryTerms.map((entry) => ({
            "@type": "DefinedTerm",
            name: entry.term,
            description: entry.shortDefinition,
            url: `${brand.publicUrl}${glossaryPath(entry.slug)}`,
            termCode: entry.slug,
          })),
        }}
      />
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="A–Z GLOSSARY"
          title="AI & Customer Support Glossary"
          highlight="Customer Support"
          description={`Clear, technical definitions of ${glossaryTerms.length} essential concepts spanning agentic RAG, eval gates, remote MCP approvals, support metrics, RLS isolation, and closing the feedback loop.`}
          primaryCta={{ href: "/learn", label: "Explore Learn Hub" }}
          secondaryCta={{ href: "/guides", label: "Read practical guides" }}
          badges={[
            `${glossaryTerms.length} defined terms`,
            `${glossaryCategories.length} topic categories`,
            "A–Z instant jump & search",
          ]}
        />

        <section
          aria-label="Glossary directory"
          className="container-site py-12 md:py-16"
        >
          <GlossaryDirectory terms={glossaryTerms} />
        </section>

        <EditorialCta
          eyebrow="SEE IT IN ACTION"
          title={`Put grounded AI support and feedback in one ${name} workspace`}
          description="Explore how retrieval gates, citation guards, remote MCP approvals, and verified releases work together—free for 14 days."
        />
      </main>
      <Footer />
    </>
  );
}
