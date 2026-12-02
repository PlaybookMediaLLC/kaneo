import { ArrowRight, Check } from "lucide-react";
import { ApiList } from "@/components/landing/api-list";
import { FadeIn } from "@/components/landing/fade-in";
import { Footer } from "@/components/landing/footer";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import {
  breadcrumbJsonLd,
  faqJsonLd,
  JsonLd,
} from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { ProductVisual } from "@/components/landing/product-visual";
import { SectionSeparator } from "@/components/landing/section-separator";
import { Button } from "@/components/ui/button";
import { type ProductPage, productPages, productPath } from "@/lib/features";
import { home, links } from "@/lib/home";

export function FeaturePage({ page }: { page: ProductPage }) {
  const related = productPages
    .filter((item) => item.slug !== page.slug)
    .slice(0, 4);
  return (
    <>
      <JsonLd data={faqJsonLd(page.faq)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Features", path: "/features" },
          { name: page.name, path: productPath(page.slug) },
        ])}
      />
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <section className="px-6 pt-16 pb-20 md:pt-24">
          <div className="mx-auto w-full max-w-6xl">
            <FadeIn className="max-w-3xl">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {page.name}
              </p>
              <h1 className="mt-5 text-balance text-4xl font-medium leading-[1.06] tracking-[-0.02em] md:text-[52px]">
                {page.title}
              </h1>
              <p className="mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground">
                {page.description}
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button
                  size="lg"
                  className="h-12 gap-2 px-5"
                  render={<a href={links.signUp} />}
                >
                  {home.hero.primaryCta}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 px-5"
                  render={<a href={links.selfHost} />}
                >
                  {home.hero.secondaryCta}
                </Button>
              </div>
            </FadeIn>
            <FadeIn delay={80} className="mt-14">
              <ProductVisual visual={page.visual} />
            </FadeIn>
          </div>
        </section>

        <SectionSeparator>
          <section
            className="px-6 py-20 md:py-28"
            aria-label={`${page.name} highlights`}
          >
            <ol className="mx-auto grid w-full max-w-6xl gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-3">
              {page.rows.map((row, index) => (
                <li key={row.title} className="bg-background p-7">
                  <p className="font-mono text-[11px] text-primary">
                    {String(index + 1).padStart(2, "0")}
                  </p>
                  <h2 className="mt-4 text-lg font-medium tracking-tight">
                    {row.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {row.body}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </SectionSeparator>

        <SectionSeparator>
          <section
            className="px-6 py-20 md:py-28"
            aria-labelledby="capabilities-title"
          >
            <div className="mx-auto grid w-full max-w-6xl gap-10 md:grid-cols-[1fr_2fr]">
              <h2
                id="capabilities-title"
                className="text-3xl font-medium tracking-[-0.02em]"
              >
                What's included
              </h2>
              <div>
                <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                  {page.capabilities.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm">
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
                <ApiList items={page.api} />
              </div>
            </div>
          </section>
        </SectionSeparator>

        <SectionSeparator>
          <section className="px-6 py-20 md:py-28" aria-labelledby="faq-title">
            <div className="mx-auto grid w-full max-w-6xl gap-10 md:grid-cols-[1fr_2fr]">
              <h2
                id="faq-title"
                className="text-3xl font-medium tracking-[-0.02em]"
              >
                Questions
              </h2>
              <dl className="divide-y border-y">
                {page.faq.map((entry) => (
                  <div key={entry.question} className="py-5">
                    <dt className="font-medium">{entry.question}</dt>
                    <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {entry.answer}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        </SectionSeparator>

        <SectionSeparator>
          <nav className="px-6 py-16" aria-label="More features">
            <ul className="mx-auto grid w-full max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((item) => (
                <li key={item.slug}>
                  <a
                    href={productPath(item.slug)}
                    className="block h-full rounded-xl border bg-card p-5 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  >
                    <span className="font-medium">{item.name}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {item.description}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </SectionSeparator>
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
