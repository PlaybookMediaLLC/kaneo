import type { Metadata } from "next";
import { Footer } from "@/components/landing/footer";
import { breadcrumbJsonLd, JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { SectionNav } from "@/components/landing/section-nav";
import { StoryCard } from "@/components/landing/story-card";
import { guidePath } from "@/lib/guides";
import { guideGroups } from "@/lib/guides/groups";
import { guideVisual } from "@/lib/guides/visuals";
import { withSocialMetadata } from "@/lib/metadata";

export const metadata: Metadata = withSocialMetadata({
  title: "Guides",
  description:
    "Guides to support and the feedback loop: why customer requests get lost, turning conversations into feedback, help centers, AI agents, roadmaps and changelogs.",
  alternates: { canonical: "/guides" },
});

// Laid out like Apple Newsroom: the section's own bar, one featured story, then a row of story
// cards per group, each with a real screen of the part of the product it covers.
export default function Page() {
  const [lead, ...firstRest] = guideGroups[0].guides;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Kaneo", path: "/" },
          { name: "Guides", path: "/guides" },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Kaneo guides",
          itemListElement: guideGroups
            .flatMap((group) => group.guides)
            .map((guide, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: guide.question,
              url: `https://kaneo.app${guidePath(guide.slug)}`,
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
        <section className="container-site pt-12 pb-12 md:pt-16 md:pb-14">
          <PageIntro
            title="Straight answers about support and the feedback loop"
            description="Customers ask for things in the support inbox, and most of those requests never reach the people who decide what to build. These guides cover how to answer customers, count what they ask for, decide what to build and tell them when it ships, whatever tools you use."
          />
        </section>

        <div className="container-site space-y-20 pb-24 md:space-y-24 md:pb-32">
          {guideGroups.map((group, index) => {
            const cards = index === 0 ? firstRest : group.guides;
            return (
              <section
                key={group.id}
                id={group.id}
                aria-labelledby={`${group.id}-title`}
              >
                <div className="flex items-baseline justify-between gap-6">
                  <h2
                    id={`${group.id}-title`}
                    className="text-display-sm md:text-display-md"
                  >
                    {group.title}
                  </h2>
                  <p className="shrink-0 text-[14px] text-muted-foreground">
                    {group.guides.length}{" "}
                    {group.guides.length === 1 ? "guide" : "guides"}
                  </p>
                </div>
                {index === 0 && lead && (
                  <StoryCard
                    featured
                    className="mt-8"
                    href={guidePath(lead.slug)}
                    label={group.label}
                    title={lead.question}
                    date={lead.updatedOn}
                    visual={guideVisual(lead.slug)}
                  />
                )}
                <ul className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {cards.map((guide) => (
                    <li key={guide.slug} className="flex">
                      <StoryCard
                        className="w-full"
                        href={guidePath(guide.slug)}
                        label={group.label}
                        title={guide.question}
                        date={guide.updatedOn}
                        visual={guideVisual(guide.slug)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </main>
      <Footer />
    </>
  );
}
