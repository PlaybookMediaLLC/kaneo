import { brand } from "@kaneo/branding";
import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  EditorialCta,
  MetricDotCard,
  PageFaqSection,
  SectionEyebrow,
} from "@/components/editorial";
import { AnnotatedScreen } from "@/components/landing/annotated-screen";
import { Footer } from "@/components/landing/footer";
import { breadcrumbJsonLd, JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { Emphasis } from "@/components/landing/product-picture";
import {
  RedirectPage,
  redirectMetadata,
} from "@/components/landing/redirect-page";
import { SectionNav } from "@/components/landing/section-nav";
import { Cta } from "@/components/landing/stage";
import { track } from "@/lib/analytics";
import { productPages, productPath } from "@/lib/features";
import { guidePath, guides } from "@/lib/guides";
import { home, links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";
import { screenshots } from "@/lib/screenshots";
import { solutionsNav } from "@/lib/section-navs";
import { solutionPath, solutions } from "@/lib/solutions";

const name = brand.name;

// Who each page speaks to, written out so names like SaaS keep their capitals.
const audience: Record<string, string> = {
  saas: "SaaS support teams",
  product: "product teams",
  agencies: "agencies",
  "developer-tools": "teams building developer tools",
  enterprise: "enterprise organizations",
  ecommerce: "ecommerce teams",
  fintech: "fintech and regulated teams",
};

type Params = { slug: string };

export const dynamicParams = false;

// "oss" was the developer-tools page's old address; it now moves visitors on.
const moved: Record<string, string> = { oss: solutionPath("developer-tools") };

export function generateStaticParams(): Params[] {
  return [
    ...solutions.map((solution) => solution.id),
    ...Object.keys(moved),
  ].map((slug) => ({ slug }));
}

const find = (slug: string) => solutions.find((item) => item.id === slug);

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (moved[slug]) return redirectMetadata(moved[slug]);
  const solution = find(slug);
  if (!solution) return {};
  return withSocialMetadata({
    title: `For ${solution.label}`,
    description: `${solution.heading} ${solution.bullets.join(". ")}.`,
    alternates: { canonical: solutionPath(solution.id) },
  });
}

export default async function SolutionPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  if (moved[slug]) return <RedirectPage to={moved[slug]} />;
  const solution = find(slug);
  if (!solution) notFound();
  const used = productPages.filter((page) =>
    solution.products.includes(page.slug),
  );
  const guide = guides[solution.href.replace("/guides/", "")];
  const others = solutions.filter((item) => item.id !== solution.id);
  const [lead, ...rest] = solution.story;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name, path: "/" },
          { name: "Solutions", path: solutionPath(solutions[0].id) },
          { name: solution.label, path: solutionPath(solution.id) },
        ])}
      />
      <Navbar />
      <SectionNav {...solutionsNav} current={solutionPath(solution.id)} />
      <main className="min-h-screen bg-background text-foreground">
        <section className="container-site pt-12 pb-14 md:pt-16 md:pb-16">
          <SectionEyebrow
            left={`SOLUTIONS · ${solution.label.toUpperCase()}`}
            right={`FOR ${(audience[solution.id] ?? solution.label).toUpperCase()}`}
            accent
          />
          <h1 className="mt-6 max-w-4xl text-balance text-display-md md:text-display-xl">
            {solution.heading}
          </h1>
          {lead && (
            <p className="mt-6 max-w-3xl text-pretty text-[19px] leading-[1.55] text-muted-foreground md:text-[21px]">
              <Emphasis text={lead} />
            </p>
          )}
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Cta
              href={links.signUp}
              className={track("Start free", "solution")}
            >
              {home.hero.primaryCta}
            </Cta>
            <Cta
              href="/demo"
              variant="outline"
              className={track("Talk to us", "solution")}
            >
              {home.hero.secondaryCta}
            </Cta>
          </div>
        </section>

        <div className="container-site">
          {solution.metrics.length > 0 && (
            <section
              aria-label="Key platform guarantees"
              className="mb-14 grid gap-4 md:mb-20 md:grid-cols-3"
            >
              {solution.metrics.map((metric) => (
                <MetricDotCard
                  key={metric.label}
                  value={metric.value}
                  label={metric.label}
                  detail={metric.detail}
                  fillRatio={metric.fillRatio}
                />
              ))}
            </section>
          )}

          {solution.tour && (
            <section aria-labelledby="tour-title">
              <SectionEyebrow left="IN THE PRODUCT" right="INTERACTIVE TOUR" />
              <h2
                id="tour-title"
                className="mt-4 mb-8 text-[19px] tracking-[-0.01em] text-muted-foreground"
              >
                {solution.tour.title}
              </h2>
              <AnnotatedScreen
                shot={screenshots[solution.tour.shot]}
                pins={solution.tour.pins}
                priority
              />
            </section>
          )}

          <section
            aria-labelledby="changes-title"
            className="mt-20 grid gap-8 border-t py-20 md:mt-28 md:py-28 lg:grid-cols-[1fr_2fr] lg:gap-16"
          >
            <div>
              <SectionEyebrow left="WORKFLOW" right="WHAT CHANGES" />
              <h2
                id="changes-title"
                className="mt-5 text-display-sm md:text-display-md"
              >
                What changes
              </h2>
            </div>
            <div>
              {rest.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 40)}
                  className="text-pretty text-[19px] leading-[1.55] text-muted-foreground md:text-[21px]"
                >
                  <Emphasis text={paragraph} />
                </p>
              ))}
              <ul className="mt-10 border-b">
                {solution.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="border-t py-4 text-[17px] leading-snug"
                  >
                    {bullet}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <nav
            aria-label="Related"
            className="grid gap-10 border-t py-16 text-[15px] md:grid-cols-3 md:py-20"
          >
            <div>
              <h2 className="eyebrow-mono">Built with</h2>
              <ul className="mt-4 space-y-2.5">
                {used.map((page) => (
                  <li key={page.slug}>
                    <a href={productPath(page.slug)} className="link-quiet">
                      {page.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            {guide && (
              <div>
                <h2 className="eyebrow-mono">Read the guide</h2>
                <a
                  href={guidePath(guide.slug)}
                  className="group mt-4 inline-flex max-w-xs items-start gap-1.5 leading-relaxed"
                >
                  <span className="link-quiet">{guide.question}</span>
                  <ArrowUpRight
                    className="mt-1 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </a>
              </div>
            )}
            <div>
              <h2 className="eyebrow-mono">Other teams</h2>
              <ul className="mt-4 space-y-2.5">
                {others.map((item) => (
                  <li key={item.id}>
                    <a href={solutionPath(item.id)} className="link-quiet">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>

        <PageFaqSection
          id="solution-faq"
          title={`${solution.label} FAQs`}
          description={`Common questions from ${audience[solution.id] ?? solution.label} evaluating ${name}.`}
          items={solution.faq}
        />

        <EditorialCta
          eyebrow={`GET ${name.toUpperCase()} FOR ${solution.label.toUpperCase()}`}
          title="Answer customers. Then ship what they asked for."
          description={home.hero.note}
          primaryCta={{ href: links.signUp, label: home.hero.primaryCta }}
          secondaryCta={{ href: "/demo", label: home.hero.secondaryCta }}
        />
      </main>
      <Footer />
    </>
  );
}
