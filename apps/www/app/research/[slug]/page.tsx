import { brand } from "@kaneo/branding";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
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
import { withSocialMetadata } from "@/lib/metadata";
import {
  getRelatedResearchEssays,
  getResearchEssay,
  researchEssays,
} from "@/lib/research";

const name = brand.name;

export function generateStaticParams() {
  return researchEssays.map((essay) => ({ slug: essay.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const essay = getResearchEssay(slug);
  if (!essay) {
    return withSocialMetadata({
      title: "Research note not found",
      description: `AI engineering and evaluation research from ${name}.`,
      alternates: { canonical: "/research" },
    });
  }

  return withSocialMetadata({
    title: `${essay.title} — AI Research`,
    description: essay.abstract,
    alternates: { canonical: `/research/${essay.slug}` },
  });
}

export default async function ResearchDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const essay = getResearchEssay(slug);
  if (!essay) notFound();

  const related = getRelatedResearchEssays(essay.slug);

  return (
    <>
      <Navbar />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Research", path: "/research" },
          { name: essay.title, path: `/research/${essay.slug}` },
        ])}
      />
      <main className="min-h-screen bg-background text-foreground">
        <article className="container-site py-12 md:py-20">
          <div className="mx-auto max-w-3xl">
            <a
              href="/research"
              className="link-quiet inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              All AI engineering research
            </a>

            <div className="mt-6">
              <SectionEyebrow
                left={`${essay.paperNumber} · ${essay.category.toUpperCase()}`}
                right={`${essay.displayDate.toUpperCase()} · ${essay.readingMinutes} MIN READ`}
                accent
              />
              <h1 className="mt-5 text-display-md text-balance md:text-display-lg">
                {essay.title}
              </h1>
              <p className="mt-4 text-[18px] leading-relaxed text-muted-foreground">
                {essay.subtitle}
              </p>
            </div>

            <FrameMarked tone="surface" className="mt-10 p-6 md:p-8">
              <p className="eyebrow-mono text-foreground">ABSTRACT</p>
              <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">
                {essay.abstract}
              </p>

              <p className="eyebrow-mono mt-6 text-foreground">
                SUMMARY INVARIANTS
              </p>
              <ul className="mt-3 space-y-2.5 text-sm text-foreground/90">
                {essay.keyFindings.map((finding) => (
                  <li key={finding} className="flex items-start gap-2.5">
                    <Check
                      className="mt-0.5 size-4 shrink-0 text-foreground"
                      aria-hidden="true"
                    />
                    <span>{finding}</span>
                  </li>
                ))}
              </ul>
            </FrameMarked>

            <div className="mt-12 space-y-12">
              {essay.sections.map((section) => (
                <section key={section.heading} className="space-y-4">
                  <h2 className="text-2xl font-normal tracking-tight text-foreground">
                    {section.heading}
                  </h2>
                  {section.paragraphs.map((paragraph) => (
                    <p
                      key={paragraph}
                      className="text-[16px] leading-relaxed text-muted-foreground"
                    >
                      {paragraph}
                    </p>
                  ))}
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="space-y-2.5 border-l-2 border-border pl-5 text-[15px] text-muted-foreground">
                      {section.bullets.map((bullet) => (
                        <li key={bullet}>{bullet}</li>
                      ))}
                    </ul>
                  )}
                  {section.codeBlock && (
                    <div className="overflow-hidden border border-border bg-stone-50 dark:bg-ink-900">
                      <div className="border-b border-border px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                        {section.codeBlock.title}
                      </div>
                      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-foreground">
                        <code>{section.codeBlock.code}</code>
                      </pre>
                    </div>
                  )}
                </section>
              ))}
            </div>

            <FrameMarked tone="signal" className="mt-12 p-6">
              <p className="eyebrow-mono text-foreground">
                OPERATIONAL PLAYBOOK
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Ready to apply this mechanism inside your support workflow?
              </p>
              <a
                href={essay.relatedBlueprintHref}
                className="link-quiet mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
              >
                {essay.relatedBlueprintLabel}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </a>
            </FrameMarked>
          </div>
        </article>

        <section className="border-t border-border py-16">
          <div className="container-site">
            <SectionEyebrow
              left="MORE RESEARCH NOTES"
              right="CONTINUE READING"
            />
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {related.map((item) => (
                <a
                  key={item.slug}
                  href={`/research/${item.slug}`}
                  className="group flex flex-col justify-between border border-border bg-stone-50 p-6 transition-colors hover:border-foreground/40 dark:bg-ink-900"
                >
                  <div>
                    <p className="eyebrow-mono">
                      {item.paperNumber} · {item.category}
                    </p>
                    <h3 className="mt-3 text-lg font-medium text-foreground group-hover:underline">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {item.subtitle}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-xs text-foreground">
                    Read note
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>

        <EditorialCta
          eyebrow="EXPERIENCE VERIFIED AI GUARDRAILS"
          title={`Run evaluated AI support natively on ${name}`}
          description="Every guardrail, eval suite, and approval workflow described in this paper ships out of the box."
          primaryCta={{ href: "/pricing", label: "Start 14-day trial" }}
          secondaryCta={{ href: "/api-reference", label: "Explore API" }}
        />
      </main>
      <Footer />
    </>
  );
}
