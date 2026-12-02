import { Footer } from "@/components/landing/footer";
import { GuideTable } from "@/components/landing/guide-table";
import { Shot } from "@/components/landing/home/kit";
import {
  breadcrumbJsonLd,
  faqJsonLd,
  JsonLd,
} from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { SectionNav } from "@/components/landing/section-nav";
import { ShareRow } from "@/components/landing/share-row";
import { ArrowLink, PillCta } from "@/components/landing/stage";
import { StoryCard } from "@/components/landing/story-card";
import { track } from "@/lib/analytics";
import type { Guide } from "@/lib/guides";
import { guidePath } from "@/lib/guides";
import { guideGroups } from "@/lib/guides/groups";
import { guideVisual } from "@/lib/guides/visuals";

const SIGN_UP = "https://cloud.kaneo.app/auth/sign-up";

function formatUpdatedOn(value: string) {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// Laid out like an Apple Newsroom article: label and date, a large headline and subhead, share
// links, a captioned picture, then a narrow reading column and more stories to finish.
export function GuidePage({ data }: { data: Guide }) {
  const path = guidePath(data.slug);
  const url = `https://kaneo.app${path}`;
  const group =
    guideGroups.find((item) =>
      item.guides.some((guide) => guide.slug === data.slug),
    ) ?? guideGroups[0];
  const visual = guideVisual(data.slug);
  const more = [...group.guides, ...guideGroups.flatMap((item) => item.guides)]
    .filter(
      (guide, index, list) =>
        guide.slug !== data.slug &&
        list.findIndex((other) => other.slug === guide.slug) === index,
    )
    .slice(0, 3);

  return (
    <>
      <JsonLd data={faqJsonLd(data.faq)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Kaneo", path: "/" },
          { name: "Guides", path: "/guides" },
          { name: data.question, path },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: data.title,
          description: data.description,
          dateModified: data.updatedOn,
          inLanguage: "en",
          mainEntityOfPage: url,
          author: { "@type": "Organization", name: "Kaneo" },
          publisher: { "@type": "Organization", name: "Kaneo" },
        }}
      />
      <Navbar />
      <SectionNav
        title="Guides"
        href="/guides"
        links={guideGroups.map((item) => ({
          label: item.label,
          href: `/guides#${item.id}`,
        }))}
      />
      <main className="min-h-screen bg-background text-foreground">
        <article>
          <header className="mx-auto w-full max-w-[680px] px-6 pt-12 md:pt-20">
            <p className="text-[12px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
              {group.label}
            </p>
            <p className="mt-1.5 text-[14px] text-muted-foreground">
              Updated{" "}
              <time dateTime={data.updatedOn}>
                {formatUpdatedOn(data.updatedOn)}
              </time>
            </p>
            <h1 className="mt-5 text-balance text-display-md md:text-display-xl">
              {data.question}
            </h1>
            <p className="mt-5 text-pretty text-[19px] leading-[1.45] text-muted-foreground md:text-[21px]">
              {data.summary}
            </p>
            <div className="mt-8">
              <ShareRow url={url} title={data.question} />
            </div>
          </header>

          <figure className="mx-auto mt-12 w-full max-w-[1000px] px-6 md:mt-16">
            <div className="overflow-hidden rounded-2xl border bg-ink-900">
              <Shot
                shot={visual.shot}
                crop={visual.crop}
                ratio="aspect-[16/10]"
                priority
                className="rounded-none shadow-none ring-0"
              />
            </div>
            <figcaption className="mx-auto mt-3 max-w-[680px] text-[13px] leading-relaxed text-muted-foreground">
              {visual.shot.alt}, in Kaneo with sample data.
            </figcaption>
          </figure>

          <div className="mx-auto w-full max-w-[680px] px-6 pt-12 pb-20 md:pt-16 md:pb-28">
            <aside className="rounded-2xl border bg-card p-6 md:p-8">
              <h2 className="text-[12px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
                Short answer
              </h2>
              <p className="mt-3 text-pretty text-[19px] leading-[1.5] text-foreground">
                {data.answer}
              </p>
            </aside>

            <div className="mt-16 space-y-14">
              {data.sections.map((section) => (
                <section key={section.heading}>
                  <h2 className="text-balance text-display-sm">
                    {section.heading}
                  </h2>
                  {section.body?.map((paragraph) => (
                    <p
                      key={paragraph.slice(0, 40)}
                      className="mt-5 text-[17px] leading-[1.7] text-foreground/80"
                    >
                      {paragraph}
                    </p>
                  ))}
                  {section.table ? <GuideTable data={section.table} /> : null}
                  {section.items ? (
                    <div className="mt-6">
                      {section.items.map((item) => (
                        <div key={item.name} className="border-t py-5">
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <h3 className="text-[17px]">
                              {item.href ? (
                                <a className="link-quiet" href={item.href}>
                                  {item.name}
                                </a>
                              ) : (
                                item.name
                              )}
                            </h3>
                            {item.meta ? (
                              <span className="text-[13px] text-muted-foreground">
                                {item.meta}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                            {item.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </section>
              ))}
            </div>

            <section className="mt-20">
              <h2 className="text-display-sm">Frequently asked</h2>
              <div className="mt-6">
                {data.faq.map((entry) => (
                  <div key={entry.question} className="border-t py-6">
                    <h3 className="text-[17px]">{entry.question}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                      {entry.answer}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <p className="mt-10 border-t pt-6 text-[13px] leading-relaxed text-muted-foreground">
              Written by the Kaneo team, who also build one of the tools
              mentioned. Last updated {formatUpdatedOn(data.updatedOn)}.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
              <PillCta href={SIGN_UP} className={track("Start free", "guide")}>
                Start free
              </PillCta>
              <ArrowLink href="/pricing">See pricing</ArrowLink>
            </div>

            {data.related.length > 0 && (
              <nav aria-label="Keep reading" className="mt-12">
                <p className="text-[13px] text-muted-foreground">
                  Keep reading
                </p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {data.related.map((link) => (
                    <li key={link.href}>
                      <a
                        className="inline-flex h-9 items-center rounded-full border px-4 text-[14px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        href={link.href}
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </article>

        <section
          aria-labelledby="more-guides"
          className="border-t bg-card/40 py-20 md:py-24"
        >
          <div className="container-site">
            <div className="flex items-baseline justify-between gap-6">
              <h2
                id="more-guides"
                className="text-display-sm md:text-display-md"
              >
                More guides
              </h2>
              <a href="/guides" className="link-quiet text-[15px]">
                View all
              </a>
            </div>
            <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {more.map((guide) => (
                <li key={guide.slug} className="flex">
                  <StoryCard
                    className="w-full"
                    href={guidePath(guide.slug)}
                    label={
                      guideGroups.find((item) =>
                        item.guides.some((other) => other.slug === guide.slug),
                      )?.label ?? "Guide"
                    }
                    title={guide.question}
                    date={guide.updatedOn}
                    visual={guideVisual(guide.slug)}
                  />
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
