import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { EditorialCta } from "@/components/editorial";
import {
  GuideDirectory,
  type GuideDirectoryGroup,
} from "@/components/guides/guide-directory";
import { Footer } from "@/components/landing/footer";
import { breadcrumbJsonLd, JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { SectionNav } from "@/components/landing/section-nav";
import { guidePath } from "@/lib/guides";
import { guideGroups } from "@/lib/guides/groups";
import { guideVisual } from "@/lib/guides/visuals";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Guides",
  description:
    "Guides to support and the feedback loop: why customer requests get lost, turning conversations into feedback, help centers, AI agents, roadmaps and changelogs.",
  alternates: { canonical: "/guides" },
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

export default function Page() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name, path: "/" },
          { name: "Guides", path: "/guides" },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `${name} guides`,
          itemListElement: guideGroups
            .flatMap((group) => group.guides)
            .map((guide, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: guide.question,
              url: `${brand.publicUrl}${guidePath(guide.slug)}`,
            })),
        }}
      />
      <Navbar />
      <SectionNav
        title="Guides"
        href="/guides"
        links={guideGroups.map((group) => ({
          label: group.label,
          href: `#${group.id}`,
        }))}
      />
      <main className="min-h-screen bg-background text-foreground">
        <section className="container-site pt-12 pb-10 md:pt-16 md:pb-12">
          <PageIntro
            title="Straight answers about support and the feedback loop"
            description="Customers ask for things in the support inbox, and most of those requests never reach the people who decide what to build. These guides cover how to answer customers, count what they ask for, decide what to build and tell them when it ships, whatever tools you use."
          />
        </section>

        <div className="container-site pb-12 md:pb-16">
          <GuideDirectory groups={directoryGroups} showFeatured />
        </div>

        <EditorialCta
          eyebrow="KEEP LEARNING"
          title="Explore the full AI support learning hub"
          description={`Combine these 16 practical guides with our A–Z glossary, AI support blueprint, and technical engineering essays—or try ${name} free for 14 days.`}
          secondaryCta={{ href: "/learn", label: "Visit Learn Hub" }}
        />
      </main>
      <Footer />
    </>
  );
}
