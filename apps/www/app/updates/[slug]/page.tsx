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
  getProductUpdate,
  getRelatedUpdates,
  productUpdates,
} from "@/lib/updates";

const name = brand.name;

export function generateStaticParams() {
  return productUpdates.map((update) => ({ slug: update.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const update = getProductUpdate(slug);
  if (!update) {
    return withSocialMetadata({
      title: "Product update not found",
      description: `Shipped platform milestones for ${name}.`,
      alternates: { canonical: "/updates" },
    });
  }

  return withSocialMetadata({
    title: `${update.title} — Product Update`,
    description: update.summary,
    alternates: { canonical: `/updates/${update.slug}` },
  });
}

export default async function UpdateDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const update = getProductUpdate(slug);
  if (!update) notFound();

  const related = getRelatedUpdates(update.slug);

  return (
    <>
      <Navbar />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Updates", path: "/updates" },
          { name: update.title, path: `/updates/${update.slug}` },
        ])}
      />
      <main className="min-h-screen bg-background text-foreground">
        <article className="container-site py-12 md:py-20">
          <div className="mx-auto max-w-3xl">
            <a
              href="/updates"
              className="link-quiet inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              All product updates
            </a>

            <div className="mt-6">
              <SectionEyebrow
                left={update.category.toUpperCase()}
                right={update.displayDate.toUpperCase()}
                accent
              />
              <h1 className="mt-5 text-display-md text-balance md:text-display-lg">
                {update.title}
              </h1>
              <p className="mt-4 text-[17px] leading-relaxed text-muted-foreground">
                {update.summary}
              </p>
            </div>

            <FrameMarked tone="surface" className="mt-10 p-6 md:p-8">
              <p className="eyebrow-mono text-foreground">SHIPPED HIGHLIGHTS</p>
              <ul className="mt-4 space-y-2.5 text-[15px] text-foreground/90">
                {update.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check
                      className="mt-0.5 size-4 shrink-0 text-foreground"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </FrameMarked>

            <div className="mt-12 space-y-10">
              {update.sections.map((section) => (
                <section key={section.heading} className="space-y-4">
                  <h2 className="text-2xl font-normal tracking-tight text-foreground">
                    {section.heading}
                  </h2>
                  <p className="text-[16px] leading-relaxed text-muted-foreground">
                    {section.body}
                  </p>
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="space-y-2 border-l-2 border-border pl-5 text-[15px] text-muted-foreground">
                      {section.bullets.map((bullet) => (
                        <li key={bullet}>{bullet}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>

            {update.relatedLinks.length > 0 && (
              <div className="mt-12 border-t border-border pt-8">
                <p className="eyebrow-mono text-foreground">
                  RELATED RESOURCES
                </p>
                <ul className="mt-4 space-y-2.5 text-[15px]">
                  {update.relatedLinks.map((link) => (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        className="link-quiet inline-flex items-center gap-1.5 text-foreground"
                      >
                        {link.label}
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </article>

        <section className="border-t border-border py-16">
          <div className="container-site">
            <SectionEyebrow
              left="MORE PRODUCT UPDATES"
              right="RECENT SHIPPED WORK"
            />
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {related.map((item) => (
                <a
                  key={item.slug}
                  href={`/updates/${item.slug}`}
                  className="group flex flex-col justify-between border border-border bg-stone-50 p-6 transition-colors hover:border-foreground/40 dark:bg-ink-900"
                >
                  <div>
                    <p className="eyebrow-mono">
                      {item.category} · {item.displayDate}
                    </p>
                    <h3 className="mt-3 text-lg font-medium text-foreground group-hover:underline">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {item.summary}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-xs text-foreground">
                    Read update
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>

        <EditorialCta
          eyebrow="EXPERIENCE THIS RELEASE"
          title={`Put ${update.title.toLowerCase()} to work`}
          description={`Start a 14-day free trial on ${name} with full access to our grounded AI guardrails, inbox, and API.`}
          primaryCta={{ href: "/pricing", label: "Start free trial" }}
          secondaryCta={{ href: "/docs", label: "Read docs" }}
        />
      </main>
      <Footer />
    </>
  );
}
