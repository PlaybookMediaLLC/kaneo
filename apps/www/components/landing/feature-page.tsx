import { ArrowUpRight } from "lucide-react";
import { EditorialCta, SectionEyebrow } from "@/components/editorial";
import { FadeIn } from "@/components/landing/fade-in";
import { FaqList } from "@/components/landing/faq-list";
import {
  FeatureSelector,
  type SelectorItem,
} from "@/components/landing/feature-selector";
import { Footer } from "@/components/landing/footer";
import {
  breadcrumbJsonLd,
  faqJsonLd,
  JsonLd,
} from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { Emphasis, Picture } from "@/components/landing/product-picture";
import { productShots } from "@/components/landing/product-visual";
import { SectionNav } from "@/components/landing/section-nav";
import {
  AppWindow,
  Headline,
  MediaPanel,
  Cta,
  type Texture,
} from "@/components/landing/stage";
import { vignettes } from "@/components/landing/vignettes/registry";
import { track } from "@/lib/analytics";
import {
  type ProductPage,
  type ProductSection,
  type ProductShot,
  productPages,
  productPath,
  type Visual,
} from "@/lib/features";
import { home, links } from "@/lib/home";
import { featuresNav } from "@/lib/section-navs";

const textureFor: Record<Visual, Texture> = {
  inbox: "ripples",
  assistant: "folds",
  help: "waves",
  roadmap: "ripples",
  status: "folds",
  changelog: "waves",
  projects: "folds",
};

const shotFor: Record<Visual, ProductShot> = {
  inbox: "inbox",
  assistant: "assistant",
  help: "helpCenter",
  roadmap: "feedback",
  status: "status",
  changelog: "changelog",
  projects: "board",
};

const numberWords = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven"];

const anchor = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Until a page has its own sections, its three rows stand in for them.
function sectionsOf(page: ProductPage): ProductSection[] {
  if (page.sections?.length) return page.sections;
  return page.rows.map((row) => ({
    id: anchor(row.title),
    label: row.title,
    icon: "sparkles",
    title: row.title,
    body: row.body,
    points: [],
    visual: row.visual
      ? { vignette: row.visual }
      : { shot: shotFor[page.visual] },
  }));
}

// A product page after Polar's: a two-line headline, the product, how it works in plain prose,
// what's included as plain cards, a numbered selector of its parts beside one large picture,
// how to start, questions, and the rest of the product. Type and hairlines carry the page;
// there are no icon chips or checkmark lists.
export function FeaturePage({ page }: { page: ProductPage }) {
  const sections = sectionsOf(page);
  const items: SelectorItem[] = sections.map((section) => ({
    id: section.id,
    title: section.title,
    body: section.body,
    points: section.points,
    visual: <Picture visual={section.visual} />,
  }));
  const overview = page.overview ?? {
    title: `${numberWords[sections.length] ?? sections.length} parts of ${page.name.toLowerCase()}`,
    subtitle: "and how each one works",
  };
  const story = page.story ?? [page.description];
  const included =
    page.included ??
    page.capabilities.map((title) => ({
      icon: "sparkles" as const,
      title,
      body: "",
    }));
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
      <SectionNav {...featuresNav} current={productPath(page.slug)} />
      <main className="min-h-screen bg-background text-foreground">
        <section className="container-site pt-12 pb-12 md:pt-16 md:pb-14">
          <FadeIn>
            <SectionEyebrow
              left="PRODUCT CAPABILITY"
              right={page.name.toUpperCase()}
              accent
              className="mb-6"
            />
            <Headline
              as="h1"
              size="lg"
              title={page.name}
              subtitle={page.title}
              className="max-w-4xl"
            />
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Cta
                href={links.signUp}
                className={track("Start free", "feature")}
              >
                {home.hero.primaryCta}
              </Cta>
              <Cta
                href="/demo"
                variant="outline"
                className={track("Talk to us", "feature")}
              >
                {home.hero.secondaryCta}
              </Cta>
            </div>
          </FadeIn>
        </section>

        <div className="container-site">
          <MediaPanel texture={textureFor[page.visual]} priority>
            <FadeIn delay={80}>
              {/* The widget lives on a customer's site, so its page shows the widget itself. */}
              {page.slug === "widget" ? (
                <div className="mx-auto max-w-sm">
                  {vignettes["brand-widget"]}
                </div>
              ) : (
                <AppWindow
                  label={page.name}
                  shot={productShots[page.visual].shot}
                  crop={productShots[page.visual].crop}
                  priority
                />
              )}
            </FadeIn>
          </MediaPanel>

          <section
            aria-labelledby="how-title"
            className="mt-20 pt-20 pb-16 md:mt-28 md:pt-28 md:pb-20"
          >
            <SectionEyebrow
              left="HOW IT WORKS"
              right="INCLUDED IN WORKSPACE"
              className="mb-8"
            />
            <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
              <h2 id="how-title" className="text-display-sm md:text-display-md">
                How it works
              </h2>
              <div className="space-y-6 text-pretty text-[19px] leading-[1.55] text-muted-foreground">
                {story.map((paragraph) => (
                  <p key={paragraph.slice(0, 40)}>
                    <Emphasis text={paragraph} />
                  </p>
                ))}
              </div>
            </div>
            <ul className="mt-16 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {included.map((item) => (
                <li key={item.title} className="rounded-md bg-card p-6">
                  <h3 className="text-[17px] leading-snug">{item.title}</h3>
                  {item.body && (
                    <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                      {item.body}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {page.api.length > 0 && (
              <p className="mt-8 max-w-3xl text-[14px] leading-relaxed text-muted-foreground">
                Also through the{" "}
                <a href="/api-reference" className="text-foreground link-quiet">
                  REST API
                </a>
                : {page.api.join(", ")}.
              </p>
            )}
          </section>

          <section aria-labelledby="parts-title" className="py-20 md:py-28">
            <SectionEyebrow
              left="ARCHITECTURE"
              right={`${sections.length} MODULES`}
              className="mb-8"
            />
            <Headline
              id="parts-title"
              title={overview.title}
              subtitle={overview.subtitle}
            />
            <FeatureSelector items={items} />
          </section>

          {page.steps && page.steps.length > 0 && (
            <section
              aria-labelledby="steps-title"
              className="grid gap-8 py-20 md:py-28 lg:grid-cols-2 lg:gap-16"
            >
              <div>
                <SectionEyebrow
                  left="ONBOARDING"
                  right="3 STEPS"
                  className="mb-6"
                />
                <h2
                  id="steps-title"
                  className="text-display-sm md:text-display-md"
                >
                  Get started
                  <span className="block text-muted-foreground">
                    in three steps
                  </span>
                </h2>
                <div className="mt-8">
                  <Cta
                    href={links.signUp}
                    className={track("Start free", "feature-steps")}
                  >
                    {home.hero.primaryCta}
                  </Cta>
                </div>
              </div>
              <ol className="border-b">
                {page.steps.map((step, index) => (
                  <li key={step.title} className="flex gap-5 border-t py-6">
                    <span className="w-6 shrink-0 pt-0.5 font-mono text-[13px] tabular-nums text-muted-foreground">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h3 className="text-[19px] leading-snug">{step.title}</h3>
                      <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                        {step.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section
            aria-labelledby="faq-title"
            className="grid gap-8 py-20 md:py-28 lg:grid-cols-2 lg:gap-16"
          >
            <div>
              <SectionEyebrow
                left="FAQS"
                right="VERIFIED DETAILS"
                className="mb-6"
              />
              <h2 id="faq-title" className="text-display-sm md:text-display-md">
                Questions
              </h2>
            </div>
            <FaqList faq={page.faq} />
          </section>

          <nav aria-label="More features" className="py-20 md:py-28">
            <SectionEyebrow
              left="PLATFORM"
              right="KEEP EXPLORING"
              className="mb-6"
            />
            <div className="flex items-baseline justify-between gap-6">
              <h2 className="text-display-sm md:text-display-md">
                The rest of the product
              </h2>
              <a href="/features" className="link-quiet text-[15px]">
                All features
              </a>
            </div>
            <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((item) => (
                <li key={item.slug} className="flex">
                  <a
                    href={productPath(item.slug)}
                    className="group flex w-full flex-col rounded-md bg-card p-6 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  >
                    <span className="flex items-start justify-between gap-3 text-[17px]">
                      {item.name}
                      <ArrowUpRight
                        className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                      {item.description}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <EditorialCta
          eyebrow="GET STARTED"
          title={`${home.closing.title} ${home.closing.subtitle}`}
          description={home.hero.note}
          primaryCta={{ href: links.signUp, label: home.closing.primaryCta }}
          secondaryCta={{ href: "/demo", label: home.closing.secondaryCta }}
        />
      </main>
      <Footer />
    </>
  );
}
