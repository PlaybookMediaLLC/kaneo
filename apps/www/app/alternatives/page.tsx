import type { Metadata } from "next";
import { BlogPostCard } from "@/components/landing/blog-post-card";
import { ContentCard } from "@/components/landing/content-card";
import { Footer } from "@/components/landing/footer";
import { breadcrumbJsonLd, JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { SectionSeparator } from "@/components/landing/section-separator";
import { getPosts } from "@/lib/blog";
import { formatBlogDateShort } from "@/lib/blog/format";
import { alternativePath, comparisonList } from "@/lib/comparisons";
import { guideList, guidePath } from "@/lib/guides";
import { withSocialMetadata } from "@/lib/metadata";
import { SectionNav } from "@/components/landing/section-nav";
import { compareNav } from "@/lib/section-navs";

export const metadata: Metadata = withSocialMetadata({
  title: "Kaneo alternatives and comparisons",
  description:
    "How Kaneo compares to Intercom, Zendesk, Help Scout, Front, Freshdesk, Crisp, Gorgias, Canny, Featurebase and Chatwoot, with prices checked on their sites.",
  alternates: { canonical: "/alternatives" },
});

const groups = [
  {
    id: "saas",
    title: "Hosted support and feedback tools",
    label: "Proprietary",
    body: "Hosted tools, like Kaneo. The differences are how they charge (per seat, per resolution, per ticket), which channels they cover, and whether feedback and a changelog are part of the product or another subscription.",
  },
  {
    id: "open-source",
    title: "Open-source support tools",
    label: "Open source",
    body: "Tools you can host yourself. Pick one of these if running the software on your own servers matters more than having feedback and a changelog in the same product.",
  },
] as const;

export default function Page() {
  const posts = getPosts().slice(0, 3);

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Kaneo", path: "/" },
          { name: "Alternatives", path: "/alternatives" },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Kaneo comparisons",
          itemListElement: comparisonList.map((comparison, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: `Kaneo vs ${comparison.competitor}`,
            url: `https://kaneo.app${alternativePath(comparison.slug)}`,
          })),
        }}
      />
      <Navbar />
      <SectionNav {...compareNav} current={"/alternatives"} />
      <main className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <section className="pt-12 pb-12 md:pt-16 md:pb-14">
          <div className="container-site">
            <PageIntro
              title={<>How Kaneo compares</>}
              description="Kaneo is customer support with feedback boards, a roadmap and a changelog built in. Here is how it sits next to the tools support teams usually weigh it against, what each one charges, and where each of them is the better answer."
            />
          </div>
        </section>

        {groups.map((group) => (
          <SectionSeparator key={group.id}>
            <section className="py-12 md:py-16">
              <div className="container-site">
                <div className="max-w-2xl">
                  <h2 className="text-display-sm md:text-display-md">
                    {group.title}
                  </h2>
                  <p className="mt-3 text-muted-foreground leading-relaxed">
                    {group.body}
                  </p>
                </div>
                <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {comparisonList
                    .filter((comparison) => comparison.category === group.id)
                    .map((comparison) => (
                      <ContentCard
                        body={comparison.summary}
                        href={alternativePath(comparison.slug)}
                        key={comparison.slug}
                        meta={[
                          group.label,
                          <time dateTime={comparison.verifiedOn} key="checked">
                            Checked {formatBlogDateShort(comparison.verifiedOn)}
                          </time>,
                        ]}
                        title={`Kaneo vs ${comparison.competitor}`}
                      />
                    ))}
                </div>
              </div>
            </section>
          </SectionSeparator>
        ))}

        <SectionSeparator>
          <section className="py-12 md:py-16">
            <div className="container-site">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <h2 className="text-display-sm md:text-display-md">
                  Guides worth reading first
                </h2>
                <a
                  className="text-muted-foreground text-sm transition-colors hover:text-foreground"
                  href="/guides"
                >
                  All guides
                </a>
              </div>
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {guideList.slice(0, 3).map((guide) => (
                  <ContentCard
                    body={guide.summary}
                    href={guidePath(guide.slug)}
                    key={guide.slug}
                    meta={[
                      "Guide",
                      <time dateTime={guide.updatedOn} key="updated">
                        Updated {formatBlogDateShort(guide.updatedOn)}
                      </time>,
                    ]}
                    title={guide.question}
                  />
                ))}
              </div>
            </div>
          </section>
        </SectionSeparator>

        {posts.length > 0 ? (
          <SectionSeparator>
            <section className="py-12 md:py-16">
              <div className="container-site">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <h2 className="text-display-sm md:text-display-md">
                    Round-ups from the blog
                  </h2>
                  <a
                    className="text-muted-foreground text-sm transition-colors hover:text-foreground"
                    href="/blog"
                  >
                    All posts
                  </a>
                </div>
                <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {posts.map((post) => (
                    <BlogPostCard key={post.slug} post={post} />
                  ))}
                </div>
              </div>
            </section>
          </SectionSeparator>
        ) : null}
      </main>
      <Footer />
    </>
  );
}
