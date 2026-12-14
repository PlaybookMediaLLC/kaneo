import { brand } from "@kaneo/branding";
import {
  ArrowUpRight,
  BookMarked,
  BookOpen,
  FlaskConical,
  Newspaper,
} from "lucide-react";
import type { Metadata } from "next";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import {
  GuideDirectory,
  type GuideDirectoryGroup,
} from "@/components/guides/guide-directory";
import { Footer } from "@/components/landing/footer";
import { breadcrumbJsonLd, JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { blogPath, getPosts } from "@/lib/blog";
import { glossaryTerms } from "@/lib/glossary";
import { guideList, guidePath } from "@/lib/guides";
import { guideGroups } from "@/lib/guides/groups";
import { guideVisual } from "@/lib/guides/visuals";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Learn — Customer Support, AI Agents & Feedback Hub",
  description: `Practical guides, the AI support blueprint, technical research, blog essays, and a ${glossaryTerms.length}-term A–Z glossary for running customer support and closing the feedback loop.`,
  alternates: { canonical: "/learn" },
});

const directoryGroups: GuideDirectoryGroup[] = guideGroups.map((group) => ({
  id: group.id,
  title: group.title,
  label: group.label,
  guides: group.guides.map((guide) => ({
    slug: guide.slug,
    href: guidePath(guide.slug),
    question: guide.question,
    title: guide.title,
    summary: guide.summary,
    description: guide.description,
    updatedOn: guide.updatedOn,
    label: group.label,
    groupId: group.id,
    visual: guideVisual(guide.slug),
  })),
}));

export default function LearnPage() {
  const recentPosts = getPosts().slice(0, 3);

  const resourceHubs = [
    {
      eyebrow: "HANDBOOK",
      title: "AI Support Blueprint",
      description:
        "A chapter-by-chapter operational handbook covering AI customer agent rollout, deterministic eval gates, and scaling the support-to-product loop.",
      href: "/blueprint",
      meta: "Structured chapters",
      icon: BookOpen,
    },
    {
      eyebrow: "AI ENGINEERING",
      title: "Research & Evals",
      description:
        "Deep dives into hybrid retrieval, citation guards, decline policies, multi-model routing, and real benchmark findings from our evaluation harness.",
      href: "/research",
      meta: "Technical papers",
      icon: FlaskConical,
    },
    {
      eyebrow: "REFERENCE",
      title: "A–Z Support & AI Glossary",
      description: `Clear, non-fluffy definitions of ${glossaryTerms.length} core terms across agentic RAG, evals, MCP, RLS isolation, support metrics, and feedback loops.`,
      href: "/glossary",
      meta: `${glossaryTerms.length} defined terms`,
      icon: BookMarked,
    },
    {
      eyebrow: "DISPATCHES",
      title: `${name} Blog`,
      description:
        "Engineering notes, product essays, and pricing analyses written by the team building unified support and product feedback software.",
      href: "/blog",
      meta: `${getPosts().length} articles`,
      icon: Newspaper,
    },
  ];

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name, path: "/" },
          { name: "Learn", path: "/learn" },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: `${name} Learning Hub`,
          url: `${brand.publicUrl}/learn`,
          description: `Guides, blueprint chapters, AI research, blog posts, and a ${glossaryTerms.length}-term glossary for customer support and product teams.`,
          hasPart: [
            {
              "@type": "WebPage",
              name: "AI Support Blueprint",
              url: `${brand.publicUrl}/blueprint`,
            },
            {
              "@type": "WebPage",
              name: "Research & Evals",
              url: `${brand.publicUrl}/research`,
            },
            {
              "@type": "WebPage",
              name: "AI & Customer Support Glossary",
              url: `${brand.publicUrl}/glossary`,
            },
            {
              "@type": "WebPage",
              name: "Guides",
              url: `${brand.publicUrl}/guides`,
            },
            {
              "@type": "Blog",
              name: `${name} Blog`,
              url: `${brand.publicUrl}/blog`,
            },
          ],
        }}
      />
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="LEARN HUB"
          title="Everything you need to run modern support and close the loop"
          highlight="close the loop"
          description={`Search ${guideList.length} practical guides, read the AI support blueprint, inspect our evaluation research, or look up ${glossaryTerms.length} core concepts in the A–Z glossary.`}
          primaryCta={{ href: "#guide-library", label: "Browse all guides" }}
          secondaryCta={{ href: "/glossary", label: "Explore A–Z Glossary" }}
          badges={[
            `${guideList.length} deep-dive guides`,
            `${glossaryTerms.length} glossary terms`,
            "AI Blueprint & Research",
          ]}
        />

        <section
          aria-labelledby="resource-hubs-heading"
          className="border-b border-border py-14 md:py-20"
        >
          <div className="container-site">
            <SectionEyebrow
              left="KNOWLEDGE LIBRARY"
              right="BLUEPRINT · RESEARCH · GLOSSARY · BLOG"
              accent
            />
            <SectionSplitHeading
              id="resource-hubs-heading"
              lead="Four ways to go deeper"
              accent="from operational playbooks to technical specs"
              className="mt-6"
            />
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {resourceHubs.map((hub) => {
                const Icon = hub.icon;
                return (
                  <a
                    key={hub.href}
                    href={hub.href}
                    className="group block h-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  >
                    <FrameMarked
                      tone="surface"
                      className="flex h-full flex-col p-6 transition-colors group-hover:border-foreground/35"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="eyebrow-mono inline-flex items-center gap-2">
                          <Icon className="size-3.5" aria-hidden="true" />
                          {hub.eyebrow}
                        </span>
                        <ArrowUpRight
                          aria-hidden="true"
                          className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
                        />
                      </div>
                      <h3 className="mt-5 text-lg font-medium tracking-[-0.015em] text-foreground">
                        {hub.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                        {hub.description}
                      </p>
                      <p className="mt-auto pt-6 font-mono text-xs text-muted-foreground">
                        {hub.meta}
                      </p>
                    </FrameMarked>
                  </a>
                );
              })}
            </div>
          </div>
        </section>

        <section
          id="guide-library"
          aria-labelledby="guide-library-heading"
          className="border-b border-border py-14 md:py-20"
        >
          <div className="container-site">
            <SectionEyebrow
              left="PRACTICAL GUIDES"
              right={`${guideList.length} GUIDES ACROSS ${guideGroups.length} TOPICS`}
            />
            <SectionSplitHeading
              id="guide-library-heading"
              lead="Step-by-step support & feedback guides"
              accent="filter by topic or search any workflow"
              description="Tool-agnostic operational advice on setting up help centers, grounding AI agents on your docs, prioritizing requests, and shipping changelogs customers actually read."
              cta={{ href: "/guides", label: "Open dedicated Guides index" }}
              className="mt-6 mb-10"
            />
            <GuideDirectory groups={directoryGroups} showFeatured={false} />
          </div>
        </section>

        {recentPosts.length > 0 ? (
          <section
            aria-labelledby="latest-blog-heading"
            className="border-b border-border py-14 md:py-20"
          >
            <div className="container-site">
              <SectionEyebrow left="LATEST FROM THE BLOG" right="FIELD NOTES" />
              <SectionSplitHeading
                id="latest-blog-heading"
                lead="Recent engineering & product essays"
                cta={{ href: "/blog", label: "Read all blog posts" }}
                className="mt-6"
              />
              <div className="mt-10 grid gap-6 md:grid-cols-3">
                {recentPosts.map((post) => (
                  <a
                    key={post.slug}
                    href={blogPath(post.slug)}
                    className="group flex h-full flex-col border border-border bg-card p-6 transition-colors hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="eyebrow-mono">{post.category.name}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {post.readingTimeMinutes} min read
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-medium leading-snug text-foreground">
                      {post.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {post.excerpt}
                    </p>
                    <span className="mt-auto inline-flex items-center gap-1 pt-6 text-sm font-medium text-foreground">
                      Read article
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        <EditorialCta
          eyebrow="PUT IT INTO PRACTICE"
          title={`Build your grounded support loop with ${name}`}
          description="Shared inbox, grounded AI customer agent, help center, status page, feedback boards, roadmap, and changelog in one workspace."
        />
      </main>
      <Footer />
    </>
  );
}
