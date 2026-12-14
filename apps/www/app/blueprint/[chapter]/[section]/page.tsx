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
import {
  allBlueprintSections,
  blueprintChapters,
  getAdjacentBlueprintSections,
  getBlueprintSection,
} from "@/lib/blueprint";
import { withSocialMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

const name = brand.name;

export function generateStaticParams() {
  return allBlueprintSections.map((section) => ({
    chapter: section.chapterSlug,
    section: section.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ chapter: string; section: string }>;
}): Promise<Metadata> {
  const { chapter, section } = await params;
  const match = getBlueprintSection(chapter, section);
  if (!match) {
    return withSocialMetadata({
      title: "Blueprint section not found",
      description: `The AI-First Support & Product Feedback Blueprint for ${name}.`,
      alternates: { canonical: "/blueprint" },
    });
  }

  return withSocialMetadata({
    title: `${match.section.number} ${match.section.title} — Blueprint`,
    description: match.section.summary,
    alternates: {
      canonical: `/blueprint/${match.section.chapterSlug}/${match.section.slug}`,
    },
  });
}

export default async function BlueprintSectionPage({
  params,
}: {
  params: Promise<{ chapter: string; section: string }>;
}) {
  const { chapter: chapterSlug, section: sectionSlug } = await params;
  const match = getBlueprintSection(chapterSlug, sectionSlug);
  if (!match) notFound();

  const { chapter, section } = match;
  const { prev, next } = getAdjacentBlueprintSections(
    chapter.slug,
    section.slug,
  );

  return (
    <>
      <Navbar />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Blueprint", path: "/blueprint" },
          {
            name: `${section.number} ${section.title}`,
            path: `/blueprint/${chapter.slug}/${section.slug}`,
          },
        ])}
      />
      <main className="min-h-screen bg-background text-foreground">
        <div className="container-site py-12 md:py-16">
          <a
            href="/blueprint"
            className="link-quiet inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to Blueprint overview
          </a>

          <div className="mt-8 grid gap-12 lg:grid-cols-[17rem_1fr] lg:gap-14">
            <aside
              aria-label="Blueprint chapters"
              className="lg:sticky lg:top-24 lg:self-start"
            >
              <div className="border border-border bg-stone-50 p-5 dark:bg-ink-900">
                <p className="eyebrow-mono text-foreground">
                  HANDBOOK NAVIGATION
                </p>
                <nav className="mt-4 space-y-5">
                  {blueprintChapters.map((ch) => (
                    <div key={ch.slug}>
                      <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        {ch.number} · {ch.title}
                      </p>
                      <ul className="mt-2 space-y-1">
                        {ch.sections.map((item) => {
                          const current =
                            item.chapterSlug === chapter.slug &&
                            item.slug === section.slug;
                          return (
                            <li key={item.slug}>
                              <a
                                href={`/blueprint/${item.chapterSlug}/${item.slug}`}
                                aria-current={current ? "page" : undefined}
                                className={cn(
                                  "flex items-baseline gap-2 px-2 py-1.5 text-xs transition-colors",
                                  current
                                    ? "bg-foreground font-medium text-background"
                                    : "text-muted-foreground hover:bg-background hover:text-foreground",
                                )}
                              >
                                <span className="shrink-0 font-mono text-[10px]">
                                  {item.number}
                                </span>
                                <span className="line-clamp-2">
                                  {item.title}
                                </span>
                              </a>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </nav>
              </div>
            </aside>

            <article className="min-w-0 max-w-3xl">
              <SectionEyebrow
                left={`CHAPTER ${chapter.number} · ${chapter.title.toUpperCase()}`}
                right={`${section.badge.toUpperCase()} · ${section.readingMinutes} MIN READ`}
                accent
              />

              <h1 className="mt-5 text-display-md text-balance md:text-display-lg">
                {section.title}
              </h1>

              <p className="mt-4 text-[17px] leading-relaxed text-muted-foreground">
                {section.summary}
              </p>

              <FrameMarked tone="surface" className="mt-8 p-6">
                <p className="eyebrow-mono text-foreground">PLAYBOOK GOAL</p>
                <p className="mt-2 text-[15px] leading-relaxed text-foreground/90">
                  {section.objective}
                </p>
              </FrameMarked>

              <div className="mt-12 space-y-12">
                {section.blocks.map((block) => (
                  <section key={block.heading} className="space-y-4">
                    <h2 className="text-2xl font-normal tracking-tight text-foreground">
                      {block.heading}
                    </h2>
                    {block.paragraphs.map((paragraph) => (
                      <p
                        key={paragraph}
                        className="text-[16px] leading-relaxed text-muted-foreground"
                      >
                        {paragraph}
                      </p>
                    ))}
                    {block.callout && (
                      <div className="border-l-2 border-foreground bg-stone-50 p-5 dark:border-signal dark:bg-ink-900">
                        <p className="eyebrow-mono text-foreground">
                          {block.callout.label}
                        </p>
                        <p className="mt-1.5 text-[15px] leading-relaxed text-foreground/90">
                          {block.callout.body}
                        </p>
                      </div>
                    )}
                    {block.checklist && block.checklist.length > 0 && (
                      <div className="border border-border bg-stone-50 p-6 dark:bg-ink-900">
                        <p className="eyebrow-mono text-foreground">
                          OPERATIONAL CHECKLIST
                        </p>
                        <ul className="mt-3.5 space-y-2.5 text-sm text-muted-foreground">
                          {block.checklist.map((item) => (
                            <li key={item} className="flex items-start gap-2.5">
                              <Check
                                className="mt-0.5 size-4 shrink-0 text-foreground"
                                aria-hidden="true"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>
                ))}
              </div>

              <FrameMarked tone="signal" className="mt-12 p-6 md:p-8">
                <p className="eyebrow-mono text-foreground">KEY TAKEAWAYS</p>
                <ul className="mt-4 space-y-2.5 text-[15px] text-foreground/90">
                  {section.keyTakeaways.map((takeaway) => (
                    <li key={takeaway} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2 size-1.5 shrink-0 bg-signal"
                      />
                      <span>{takeaway}</span>
                    </li>
                  ))}
                </ul>
              </FrameMarked>

              <nav
                aria-label="Adjacent blueprint sections"
                className="mt-12 grid gap-4 border-t border-border pt-8 sm:grid-cols-2"
              >
                {prev ? (
                  <a
                    href={`/blueprint/${prev.chapterSlug}/${prev.slug}`}
                    className="group border border-border bg-stone-50 p-5 transition-colors hover:border-foreground/40 dark:bg-ink-900"
                  >
                    <span className="eyebrow-mono inline-flex items-center gap-1.5">
                      <ArrowLeft className="size-3" aria-hidden="true" />
                      PREVIOUS · {prev.number}
                    </span>
                    <p className="mt-2 text-sm font-medium text-foreground group-hover:underline">
                      {prev.title}
                    </p>
                  </a>
                ) : (
                  <div />
                )}
                {next ? (
                  <a
                    href={`/blueprint/${next.chapterSlug}/${next.slug}`}
                    className="group border border-border bg-stone-50 p-5 text-right transition-colors hover:border-foreground/40 dark:bg-ink-900"
                  >
                    <span className="eyebrow-mono inline-flex items-center justify-end gap-1.5">
                      NEXT · {next.number}
                      <ArrowRight className="size-3" aria-hidden="true" />
                    </span>
                    <p className="mt-2 text-sm font-medium text-foreground group-hover:underline">
                      {next.title}
                    </p>
                  </a>
                ) : (
                  <a
                    href="/customers"
                    className="group border border-border bg-stone-50 p-5 text-right transition-colors hover:border-foreground/40 dark:bg-ink-900"
                  >
                    <span className="eyebrow-mono inline-flex items-center justify-end gap-1.5">
                      NEXT STEP
                      <ArrowRight className="size-3" aria-hidden="true" />
                    </span>
                    <p className="mt-2 text-sm font-medium text-foreground group-hover:underline">
                      Inspect Reference Architectures
                    </p>
                  </a>
                )}
              </nav>
            </article>
          </div>
        </div>

        <EditorialCta
          eyebrow="OPERATE THIS PLAYBOOK"
          title={`Run this workflow natively on ${name}`}
          description="Every guardrail, eval gate, MCP approval flow, and feedback loop in this blueprint ships out of the box."
          primaryCta={{ href: "/pricing", label: "View plans & BYOK" }}
          secondaryCta={{ href: "/docs", label: "Read documentation" }}
        />
      </main>
      <Footer />
    </>
  );
}
