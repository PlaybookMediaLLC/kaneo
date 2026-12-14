import { brand } from "@kaneo/branding";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  EditorialCta,
  FrameMarked,
  MetricDotCard,
  PageFaqSection,
  SectionEyebrow,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { breadcrumbJsonLd, JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import {
  customerStories,
  getCustomerStory,
  getRelatedCustomerStories,
} from "@/lib/customers";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export function generateStaticParams() {
  return customerStories.map((story) => ({ slug: story.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const story = getCustomerStory(slug);
  if (!story) {
    return withSocialMetadata({
      title: "Architecture not found",
      description: `Reference architectures and Customer Zero deployments for ${name}.`,
      alternates: { canonical: "/customers" },
    });
  }

  return withSocialMetadata({
    title: story.title,
    description: story.summary,
    alternates: { canonical: `/customers/${story.slug}` },
  });
}

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const story = getCustomerStory(slug);
  if (!story) notFound();

  const related = getRelatedCustomerStories(story.slug);

  return (
    <>
      <Navbar />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Customers", path: "/customers" },
          { name: story.shortTitle, path: `/customers/${story.slug}` },
        ])}
      />
      <main className="min-h-screen bg-background text-foreground">
        <section className="border-b border-border py-12 md:py-20">
          <div className="container-site">
            <a
              href="/customers"
              className="link-quiet inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              All architectures & Customer Zero
            </a>

            <div className="mt-6 max-w-4xl">
              <p className="eyebrow-mono inline-flex items-center gap-2 text-foreground">
                <span
                  aria-hidden="true"
                  className="inline-block size-1.5 bg-signal"
                />
                {story.eyebrow}
              </p>
              <h1 className="mt-4 text-display-md text-balance md:text-display-xl">
                {story.title}
              </h1>
              <p className="mt-5 max-w-2xl text-pretty text-[17px] leading-relaxed text-muted-foreground">
                {story.summary}
              </p>
            </div>

            <dl className="mt-10 grid gap-4 border-y border-border py-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="eyebrow-mono">TYPE</dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {story.badge}
                </dd>
              </div>
              <div>
                <dt className="eyebrow-mono">USE CASE</dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {story.useCase}
                </dd>
              </div>
              <div>
                <dt className="eyebrow-mono">SEGMENT</dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {story.segment}
                </dd>
              </div>
              <div>
                <dt className="eyebrow-mono">GUARDRAIL MODE</dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {story.guardrailMode}
                </dd>
              </div>
            </dl>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {story.metrics.map((metric) => (
                <MetricDotCard
                  key={metric.label}
                  value={metric.value}
                  label={metric.label}
                  detail={metric.detail}
                  fillRatio={metric.fillRatio}
                />
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 md:py-24">
          <div className="container-site">
            <div className="grid gap-12 lg:grid-cols-[0.34fr_1fr] lg:gap-16">
              <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
                <FrameMarked tone="surface" className="p-6">
                  <p className="eyebrow-mono text-foreground">TEAM PROFILE</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {story.teamProfile}
                  </p>

                  <p className="eyebrow-mono mt-6 text-foreground">
                    STACK CONSOLIDATED
                  </p>
                  <ul className="mt-2.5 space-y-2 text-sm text-muted-foreground">
                    {story.stackReplaced.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="mt-2 size-1 shrink-0 bg-foreground/50"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="eyebrow-mono mt-6 text-foreground">
                    CHANNELS ENABLED
                  </p>
                  <ul className="mt-2.5 space-y-2 text-sm text-muted-foreground">
                    {story.channelsEnabled.map((channel) => (
                      <li key={channel} className="flex items-start gap-2">
                        <Check
                          className="mt-0.5 size-3.5 shrink-0 text-foreground"
                          aria-hidden="true"
                        />
                        <span>{channel}</span>
                      </li>
                    ))}
                  </ul>
                </FrameMarked>

                <FrameMarked tone="default" className="p-5">
                  <p className="eyebrow-mono text-foreground">DISCLOSURE</p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {story.honestDisclosure}
                  </p>
                </FrameMarked>
              </aside>

              <div className="space-y-14">
                <div>
                  <SectionEyebrow left="01 · THE CHALLENGE" />
                  <h2 className="mt-5 text-display-sm">
                    Why fragmented stacks break down
                  </h2>
                  <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
                    {story.problemStatement}
                  </p>
                </div>

                <div>
                  <SectionEyebrow left="02 · UNIFIED ARCHITECTURE" accent />
                  <h2 className="mt-5 text-display-sm">
                    How the system fits together on {name}
                  </h2>
                  <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
                    {story.architectureOverview}
                  </p>

                  <div className="mt-8 space-y-5">
                    {story.workflowNotes.map((note) => (
                      <FrameMarked
                        key={note.heading}
                        tone="surface"
                        className="p-6"
                      >
                        <h3 className="text-lg font-medium text-foreground">
                          {note.heading}
                        </h3>
                        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                          {note.body}
                        </p>
                      </FrameMarked>
                    ))}
                  </div>
                </div>

                <div>
                  <SectionEyebrow left="03 · ROLLOUT TIMELINE" />
                  <h2 className="mt-5 text-display-sm">
                    Phase-by-phase implementation plan
                  </h2>
                  <ol className="mt-6 space-y-5">
                    {story.rollout.map((step) => (
                      <li
                        key={step.phase}
                        className="border border-border bg-stone-50 p-6 dark:bg-ink-900"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="eyebrow-mono text-foreground">
                            {step.phase}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {step.window}
                          </span>
                        </div>
                        <h3 className="mt-2 text-lg font-medium text-foreground">
                          {step.title}
                        </h3>
                        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                          {step.summary}
                        </p>
                        <ul className="mt-4 space-y-2 border-t border-border pt-4 text-sm text-muted-foreground">
                          {step.deliverables.map((deliverable) => (
                            <li
                              key={deliverable}
                              className="flex items-start gap-2.5"
                            >
                              <Check
                                className="mt-0.5 size-4 shrink-0 text-foreground"
                                aria-hidden="true"
                              />
                              <span>{deliverable}</span>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-border py-16 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="RELATED ARCHITECTURES"
              right="CONTINUE EXPLORING"
            />
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {related.map((item) => (
                <a
                  key={item.slug}
                  href={`/customers/${item.slug}`}
                  className="group flex flex-col justify-between border border-border bg-stone-50 p-6 transition-colors hover:border-foreground/40 dark:bg-ink-900"
                >
                  <div>
                    <p className="eyebrow-mono">{item.badge}</p>
                    <h3 className="mt-3 text-lg font-medium text-foreground group-hover:underline">
                      {item.shortTitle}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {item.summary}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-xs text-foreground">
                    Inspect architecture
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>

        <PageFaqSection title="Blueprint FAQs" items={story.faqs} />

        <EditorialCta
          eyebrow="BUILD THIS ARCHITECTURE"
          title={`Put this blueprint live with ${name}`}
          description="Start on a 14-day free trial or schedule a guided migration and eval-suite setup with our engineering team."
          primaryCta={{
            href: "/deployment-services",
            label: "Explore deployment services",
          }}
          secondaryCta={{ href: "/pricing", label: "See pricing" }}
        />
      </main>
      <Footer />
    </>
  );
}
