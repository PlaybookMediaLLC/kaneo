import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import {
  EditorialCta,
  FrameMarked,
  SectionEyebrow,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { allBlueprintSections, blueprintChapters } from "@/lib/blueprint";
import { alternativePath, comparisonList } from "@/lib/comparisons";
import { customerStories } from "@/lib/customers";
import { productPages, productPath } from "@/lib/features";
import { guideList, guidePath } from "@/lib/guides";
import { withSocialMetadata } from "@/lib/metadata";
import { researchEssays } from "@/lib/research";
import { solutionPath, solutions } from "@/lib/solutions";
import { productUpdates } from "@/lib/updates";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Site Map",
  description: `Complete HTML site map for ${name}: Product, AI Flywheel, AI Technology, Channels, Integrations, Solutions, Comparisons, Blueprint, Research, Updates, Blog, Guides, Glossary, Company, Legal, Docs, and Agentic Discovery.`,
  alternates: { canonical: "/site-map" },
});

type SiteMapLink = { label: string; href: string };
type SiteMapGroup = {
  title: string;
  eyebrow: string;
  links: SiteMapLink[];
};

const primaryGroups: SiteMapGroup[] = [
  {
    title: "Product",
    eyebrow: "CORE PLATFORM",
    links: [
      { label: "Home", href: "/" },
      { label: "All features", href: "/features" },
      { label: "Pricing & cost estimator", href: "/pricing" },
      { label: "ROI calculator", href: "/roi-calculator" },
      { label: "Interactive demo", href: "/demo" },
      ...productPages.map((page) => ({
        label: page.title,
        href: productPath(page.slug),
      })),
    ],
  },
  {
    title: "AI Flywheel",
    eyebrow: "TRAIN · TEST · DEPLOY · ANALYZE",
    links: [
      { label: "Customer Agent overview", href: "/customer-agent" },
      { label: "AI capabilities flywheel", href: "/capabilities" },
      { label: "Train & knowledge sources", href: "/product/train" },
      { label: "Testing & eval gates", href: "/product/testing" },
      { label: "Analyze & knowledge gaps", href: "/product/analyze" },
      { label: "Procedures & skills", href: "/product/procedures" },
      { label: "Operations & Autopilot", href: "/product/operator" },
      { label: "Customer support platform", href: "/product/service" },
    ],
  },
  {
    title: "AI Technology",
    eyebrow: "ENGINE & DEVELOPER PLATFORM",
    links: [
      { label: "AI Engine architecture", href: "/ai-engine" },
      { label: "AI Models & BYOK", href: "/ai-models" },
      { label: "API & MCP platform", href: "/api-platform" },
      { label: "CLI for AI agents", href: "/cli" },
      { label: "Trust & security", href: "/security" },
      { label: "AI Engineering Research", href: "/research" },
    ],
  },
  {
    title: "Channels",
    eyebrow: "OMNICHANNEL SUPPORT",
    links: [
      { label: "All channels", href: "/channels" },
      { label: "Live chat & mobile SDKs", href: "/channels/live-chat" },
      { label: "Two-way email mailboxes", href: "/channels/email" },
      { label: "Voice AI (Twilio, SIP & WebRTC)", href: "/channels/voice" },
      {
        label: "Social & SMS (WhatsApp, IG, Messenger, Discord, SMS)",
        href: "/channels/social",
      },
      { label: "Slack AI agent & alerts", href: "/channels/slack" },
      { label: "GitHub Issues inbox", href: "/channels/github" },
    ],
  },
  {
    title: "Integrations",
    eyebrow: "ECOSYSTEM & MCP CONNECTORS",
    links: [
      { label: "Integrations directory", href: "/integrations" },
      {
        label: "Works alongside your helpdesk",
        href: "/integrations/helpdesk",
      },
      { label: "GitHub integration", href: "/integrations/github" },
      { label: "Linear integration", href: "/integrations/linear" },
      { label: "Slack integration", href: "/integrations/slack" },
      { label: "Zendesk migration & sync", href: "/integrations/zendesk" },
      { label: "Intercom migration & sync", href: "/integrations/intercom" },
    ],
  },
  {
    title: "Solutions",
    eyebrow: "BY TEAM & INDUSTRY",
    links: [
      ...solutions.map((solution) => ({
        label: solution.label,
        href: solutionPath(solution.id),
      })),
      { label: "Startups program", href: "/startups" },
      { label: "Customer Zero & architectures", href: "/customers" },
      ...customerStories.map((story) => ({
        label: story.shortTitle,
        href: `/customers/${story.slug}`,
      })),
    ],
  },
  {
    title: "Comparisons",
    eyebrow: "COMPARE ALTERNATIVES",
    links: [
      { label: "All comparisons", href: "/alternatives" },
      ...comparisonList.map((comparison) => ({
        label: `${comparison.competitor} alternative`,
        href: alternativePath(comparison.slug),
      })),
    ],
  },
  {
    title: "Resources & Learning",
    eyebrow: "HUBS & GLOSSARY",
    links: [
      { label: "AI Support Blueprint", href: "/blueprint" },
      { label: "AI Research & Evals", href: "/research" },
      { label: "Product Updates", href: "/updates" },
      { label: "Blog", href: "/blog" },
      { label: "Guides", href: "/guides" },
      { label: "Learn hub", href: "/learn" },
      { label: "Support & AI Glossary", href: "/glossary" },
    ],
  },
  {
    title: "Company",
    eyebrow: "PLAYBOOKMEDIA LLC",
    links: [
      { label: `About ${name}`, href: "/about" },
      { label: "Careers", href: "/careers" },
      { label: "Deployment services", href: "/deployment-services" },
      { label: "Contact sales", href: "/contact-sales" },
      { label: "Press kit", href: "/press" },
      { label: "Support", href: "/support" },
      { label: "Site map", href: "/site-map" },
    ],
  },
  {
    title: "Docs & API",
    eyebrow: "TECHNICAL REFERENCE",
    links: [
      { label: "Documentation home", href: "/docs" },
      { label: "Interactive API reference", href: "/api-reference" },
      { label: "OpenAPI JSON spec", href: "/openapi.json" },
    ],
  },
  {
    title: "Legal & Trust",
    eyebrow: "POLICIES",
    links: [
      { label: "Security controls", href: "/security" },
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms of service", href: "/terms" },
    ],
  },
  {
    title: "Agentic Discovery",
    eyebrow: "MACHINE-READABLE ENDPOINTS",
    links: [
      { label: "Canonical facts (/ai-instructions)", href: "/ai-instructions" },
      { label: "LLM index (/llms.txt)", href: "/llms.txt" },
      { label: "Full LLM bundle (/llms-full.txt)", href: "/llms-full.txt" },
      {
        label: "Agent setup playbook (/getting-started.md)",
        href: "/getting-started.md",
      },
      { label: "Agent auth guide (/auth.md)", href: "/auth.md" },
      {
        label: "MCP server card (/.well-known/mcp/server-card.json)",
        href: "/.well-known/mcp/server-card.json",
      },
      { label: "XML sitemap (/sitemap.xml)", href: "/sitemap.xml" },
    ],
  },
];

export default function SiteMapPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <section className="border-b border-border py-14 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="SITE DIRECTORY"
              right="COMPLETE INDEX"
              accent
            />
            <h1 className="mt-5 text-display-md text-balance md:text-display-xl">
              {name} site map
            </h1>
            <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-muted-foreground">
              Every major product page, AI technology overview, channel,
              integration, comparison, playbook chapter, technical research
              paper, release note, documentation hub, and machine-readable
              endpoint across {name}.
            </p>
          </div>
        </section>

        <section className="border-b border-border py-16 md:py-20">
          <div className="container-site">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {primaryGroups.map((group) => (
                <FrameMarked
                  key={group.title}
                  tone="surface"
                  className="p-6 md:p-7"
                >
                  <p className="eyebrow-mono text-muted-foreground">
                    {group.eyebrow}
                  </p>
                  <h2 className="mt-2 text-xl font-normal tracking-tight text-foreground">
                    {group.title}
                  </h2>
                  <ul className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <a
                          href={link.href}
                          className="link-quiet text-muted-foreground hover:text-foreground"
                        >
                          {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section className="border-b border-border py-16 md:py-20">
          <div className="container-site space-y-12">
            <div>
              <SectionEyebrow
                left="THE AI-FIRST SUPPORT BLUEPRINT"
                right={`${allBlueprintSections.length} SECTIONS`}
                accent
              />
              <div className="mt-6 grid gap-6 md:grid-cols-3">
                {blueprintChapters.map((chapter) => (
                  <div
                    key={chapter.slug}
                    className="border border-border bg-stone-50 p-6 dark:bg-ink-900"
                  >
                    <p className="eyebrow-mono text-foreground">
                      CHAPTER {chapter.number}
                    </p>
                    <h3 className="mt-2 text-lg font-medium text-foreground">
                      {chapter.title}
                    </h3>
                    <ul className="mt-4 space-y-2 text-sm">
                      {chapter.sections.map((section) => (
                        <li key={section.slug}>
                          <a
                            href={`/blueprint/${section.chapterSlug}/${section.slug}`}
                            className="link-quiet text-muted-foreground hover:text-foreground"
                          >
                            {section.number} {section.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-8 lg:grid-cols-2">
              <div>
                <SectionEyebrow
                  left="AI ENGINEERING RESEARCH"
                  right={`${researchEssays.length} PAPERS`}
                />
                <ul className="mt-5 space-y-2.5 text-sm">
                  {researchEssays.map((essay) => (
                    <li key={essay.slug}>
                      <a
                        href={`/research/${essay.slug}`}
                        className="link-quiet text-muted-foreground hover:text-foreground"
                      >
                        <span className="mr-2 font-mono text-xs text-foreground">
                          {essay.paperNumber}
                        </span>
                        {essay.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <SectionEyebrow
                  left="PRODUCT UPDATES"
                  right={`${productUpdates.length} RELEASES`}
                />
                <ul className="mt-5 space-y-2.5 text-sm">
                  {productUpdates.map((update) => (
                    <li key={update.slug}>
                      <a
                        href={`/updates/${update.slug}`}
                        className="link-quiet text-muted-foreground hover:text-foreground"
                      >
                        <span className="mr-2 font-mono text-xs text-foreground">
                          {update.date}
                        </span>
                        {update.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <SectionEyebrow
                left="GUIDES ARCHIVE"
                right={`${guideList.length} GUIDES`}
              />
              <ul className="mt-5 grid gap-2.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {guideList.map((guide) => (
                  <li key={guide.slug}>
                    <a
                      href={guidePath(guide.slug)}
                      className="link-quiet text-muted-foreground hover:text-foreground"
                    >
                      {guide.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <EditorialCta
          eyebrow="EXPLORE THE PLATFORM"
          title={`Ready to see ${name} in action?`}
          description="Try the interactive demo, inspect our transparent pricing, or start a 14-day free trial."
          primaryCta={{ href: "/pricing", label: "Start free trial" }}
          secondaryCta={{ href: "/demo", label: "View demo" }}
        />
      </main>
      <Footer />
    </>
  );
}
