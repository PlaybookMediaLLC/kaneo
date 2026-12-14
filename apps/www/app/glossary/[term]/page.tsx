import { brand } from "@kaneo/branding";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  EditorialCta,
  FrameMarked,
  SectionEyebrow,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { breadcrumbJsonLd, JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import {
  type GlossaryTerm,
  getGlossaryTerm,
  glossaryPath,
  glossaryTerms,
} from "@/lib/glossary";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

type Params = { term: string };

export function generateStaticParams(): Params[] {
  return glossaryTerms.map((entry) => ({ term: entry.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { term: slug } = await params;
  const entry = getGlossaryTerm(slug);
  if (!entry) return {};

  return withSocialMetadata({
    title: `${entry.term} — AI & Support Glossary`,
    description: entry.shortDefinition,
    alternates: { canonical: glossaryPath(entry.slug) },
  });
}

function resolveRelated(entry: GlossaryTerm): GlossaryTerm[] {
  return entry.relatedSlugs
    .map((slug) => getGlossaryTerm(slug))
    .filter((item): item is GlossaryTerm => Boolean(item));
}

export default async function GlossaryTermPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { term: slug } = await params;
  const entry = getGlossaryTerm(slug);
  if (!entry) notFound();

  const related = resolveRelated(entry);
  const path = glossaryPath(entry.slug);

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name, path: "/" },
          { name: "Glossary", path: "/glossary" },
          { name: entry.term, path },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "DefinedTerm",
          name: entry.term,
          description: entry.shortDefinition,
          url: `${brand.publicUrl}${path}`,
          termCode: entry.slug,
          inDefinedTermSet: {
            "@type": "DefinedTermSet",
            name: `${name} AI & Customer Support Glossary`,
            url: `${brand.publicUrl}/glossary`,
          },
        }}
      />
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <section className="border-b border-border py-12 md:py-16">
          <div className="container-site">
            <a
              href="/glossary"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to A–Z Glossary
            </a>

            <div className="mt-6 max-w-3xl">
              <SectionEyebrow
                left={entry.category.toUpperCase()}
                right="GLOSSARY DEFINITION"
                accent
              />
              <h1 className="mt-5 text-display-md text-balance text-foreground md:text-display-xl">
                {entry.term}
              </h1>

              <FrameMarked tone="signal" className="mt-8 p-6 md:p-8">
                <p className="eyebrow-mono text-foreground">DEFINITION</p>
                <p className="mt-3 text-pretty text-[18px] leading-relaxed text-foreground md:text-[20px]">
                  {entry.shortDefinition}
                </p>
              </FrameMarked>
            </div>
          </div>
        </section>

        <section className="container-site py-12 md:py-16">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
            <article className="max-w-3xl space-y-12">
              <div>
                <h2 className="text-display-sm text-foreground">
                  How it works
                </h2>
                <div className="mt-4 space-y-4 text-[16px] leading-relaxed text-muted-foreground">
                  {entry.deepDive.map((paragraph) => (
                    <p key={paragraph.slice(0, 48)}>{paragraph}</p>
                  ))}
                </div>
              </div>

              <div className="border-t border-border pt-10">
                <h2 className="text-display-sm text-foreground">
                  Why it matters
                </h2>
                <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
                  {entry.whyItMatters}
                </p>
              </div>

              <div className="border-t border-border pt-10">
                <FrameMarked tone="surface" className="p-6 md:p-8">
                  <p className="eyebrow-mono text-foreground">
                    IN PRACTICE WITH {name.toUpperCase()}
                  </p>
                  <h2 className="mt-3 text-display-sm text-foreground">
                    How {name} handles {entry.term}
                  </h2>
                  <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
                    {entry.howPlatformHandlesIt}
                  </p>
                  <div className="mt-6">
                    <a
                      href={entry.learnMoreHref}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline underline-offset-4 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                    >
                      Explore how this works in {name}
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </a>
                  </div>
                </FrameMarked>
              </div>
            </article>

            <aside className="space-y-6 lg:sticky lg:top-24">
              <FrameMarked tone="default" className="p-6">
                <p className="eyebrow-mono">QUICK FACTS</p>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-3">
                    <dt className="text-muted-foreground">Category</dt>
                    <dd className="font-medium text-foreground">
                      {entry.category}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-3">
                    <dt className="text-muted-foreground">Term ID</dt>
                    <dd className="font-mono text-xs text-foreground">
                      {entry.slug}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-muted-foreground">Deep dive</dt>
                    <dd>
                      <a
                        href={entry.learnMoreHref}
                        className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                      >
                        Read more
                      </a>
                    </dd>
                  </div>
                </dl>
              </FrameMarked>

              {related.length > 0 ? (
                <div className="border border-border bg-card p-6">
                  <h2 className="eyebrow-mono text-foreground">
                    RELATED TERMS
                  </h2>
                  <ul className="mt-4 divide-y divide-border/70">
                    {related.map((item) => (
                      <li key={item.slug} className="py-3 first:pt-0 last:pb-0">
                        <a
                          href={glossaryPath(item.slug)}
                          className="group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-foreground group-hover:underline">
                              {item.term}
                            </span>
                            <ArrowUpRight
                              aria-hidden="true"
                              className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
                            />
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {item.shortDefinition}
                          </p>
                        </a>
                      </li>
                    ))}
                  </ul>
                  <a
                    href="/glossary"
                    className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                  >
                    Browse all {glossaryTerms.length} terms
                    <ArrowRight className="size-3" aria-hidden="true" />
                  </a>
                </div>
              ) : null}
            </aside>
          </div>
        </section>

        <EditorialCta
          eyebrow="TRY IT YOURSELF"
          title={`See ${entry.term} in practice with ${name}`}
          description="Unified shared inbox, grounded AI customer agent, eval gates, feedback boards, roadmap, and changelog with flat pricing and unlimited BYOK AI."
        />
      </main>
      <Footer />
    </>
  );
}
