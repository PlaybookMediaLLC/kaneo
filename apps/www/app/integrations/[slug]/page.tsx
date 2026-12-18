import { brand } from "@kaneo/branding";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import {
  type Connector,
  connectorBySlug,
  connectorList,
  connectorPath,
} from "@/lib/connectors";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

type Params = { slug: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return connectorList.map((connector) => ({ slug: connector.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const connector = connectorBySlug[slug];
  if (!connector) return {};
  return withSocialMetadata({
    title: `${connector.name} integration`,
    description: `${connector.tagline} ${connector.overview}`,
    alternates: { canonical: connectorPath(connector.slug) },
  });
}

function monogram(label: string) {
  const words = label
    .replace(/[^A-Za-z0-9\s]+/g, " ")
    .trim()
    .split(/\s+/);
  if (words.length >= 2) {
    return `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase();
  }
  return label.slice(0, 2).toUpperCase();
}

export default async function ConnectorDetailPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const connector = connectorBySlug[slug];
  if (!connector) notFound();

  const related = connector.relatedSlugs
    .map((relSlug) => connectorBySlug[relSlug])
    .filter((entry): entry is Connector => Boolean(entry))
    .slice(0, 6);

  const isHelpdesk = connector.category === "Support & CRM";

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name, path: "/" },
          { name: "Integrations", path: "/integrations" },
          { name: connector.name, path: connectorPath(connector.slug) },
        ])}
      />
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <section className="border-b border-border pt-8 pb-14 md:pt-10 md:pb-16">
          <div className="container-site">
            <a
              href="/integrations"
              className="link-quiet inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Browse all integrations
            </a>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-12 shrink-0 place-items-center border border-border bg-stone-50 font-mono text-sm font-medium tracking-wider text-foreground dark:bg-ink-900"
              >
                {monogram(connector.name)}
              </span>
              <div>
                <p className="eyebrow-mono inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-block size-1.5 bg-signal"
                  />
                  {connector.category}
                </p>
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                  {connector.authMethod}
                </p>
              </div>
            </div>

            <h1 className="mt-6 max-w-4xl text-balance text-display-md md:text-display-xl">
              {connector.name} + {name}
            </h1>
            <p className="mt-4 max-w-2xl text-pretty text-[18px] leading-relaxed text-muted-foreground md:text-[20px]">
              {connector.tagline}
            </p>
          </div>
        </section>

        <section className="container-site py-14 md:py-20">
          <div className="grid gap-12 lg:grid-cols-[1fr_21rem] lg:gap-16">
            <div className="space-y-14">
              <div>
                <SectionEyebrow
                  left="OVERVIEW"
                  right={connector.name.toUpperCase()}
                />
                <h2 className="mt-5 text-display-sm">
                  How {connector.name} fits into your workflow
                </h2>
                <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
                  {connector.overview}
                </p>
              </div>

              <div>
                <SectionEyebrow left="CAPABILITIES" right="WHAT YOU CAN DO" />
                <h2 className="mt-5 text-display-sm">What you can do</h2>
                <ul className="mt-6 divide-y divide-border border-y border-border">
                  {connector.capabilities.map((capability) => (
                    <li
                      key={capability}
                      className="flex items-start gap-3 py-4 text-[15px] leading-relaxed text-foreground"
                    >
                      <Check
                        aria-hidden="true"
                        className="mt-1 size-4 shrink-0 text-foreground"
                      />
                      <span>{capability}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <SectionEyebrow left="SETUP" right="HOW IT WORKS" />
                <h2 className="mt-5 text-display-sm">How it works</h2>
                <ol className="mt-6 divide-y divide-border border-y border-border">
                  {connector.howItWorks.map((step, index) => (
                    <li
                      key={step}
                      className="flex items-start gap-5 py-4 text-[15px] leading-relaxed"
                    >
                      <span className="w-6 shrink-0 pt-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="text-muted-foreground">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <SectionEyebrow
                  left="AI & MCP"
                  right="AGENT CAPABILITIES"
                  accent
                />
                <FrameMarked tone="surface" className="mt-5 p-6 md:p-8">
                  <h2 className="text-xl font-medium text-foreground">
                    MCP &amp; AI Agent notes
                  </h2>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                    {connector.mcpNote}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-4 text-sm">
                    <a
                      href={connectorPath("custom-mcp")}
                      className="link-quiet inline-flex items-center gap-1.5 font-medium text-foreground"
                    >
                      Remote MCP connectors
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                    <a
                      href="/product/ai"
                      className="link-quiet inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
                    >
                      Explore the AI assistant
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </FrameMarked>
              </div>
            </div>

            <aside className="lg:sticky lg:top-24 lg:self-start">
              <FrameMarked tone="surface" className="p-6">
                <p className="eyebrow-mono">CONNECTOR DETAILS</p>
                <dl className="mt-5 space-y-4 border-t border-border pt-5 text-sm">
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      Category
                    </dt>
                    <dd className="mt-1 font-medium text-foreground">
                      {connector.category}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      Authentication
                    </dt>
                    <dd className="mt-1 text-foreground">
                      {connector.authMethod}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      Availability
                    </dt>
                    <dd className="mt-1 text-foreground">{connector.plans}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      Documentation
                    </dt>
                    <dd className="mt-1">
                      <a
                        href={connector.docsHref}
                        className="link-quiet inline-flex items-center gap-1 text-foreground"
                      >
                        {connector.docsHref === "/api-reference"
                          ? "API Reference"
                          : "Integration Docs"}
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </a>
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 flex flex-col gap-2.5 border-t border-border pt-6">
                  <Button
                    size="lg"
                    className="w-full rounded-none"
                    render={<a href={links.signUp} />}
                  >
                    Start free trial
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full rounded-none"
                    render={<a href="/demo" />}
                  >
                    Talk to us
                  </Button>
                </div>

                {isHelpdesk && (
                  <div className="mt-5 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
                    Planning a staged migration or coexistence setup?{" "}
                    <a
                      href="/integrations/helpdesk"
                      className="link-quiet text-foreground"
                    >
                      Read the helpdesk coexistence guide
                    </a>
                    .
                  </div>
                )}
              </FrameMarked>
            </aside>
          </div>
        </section>

        <section
          aria-labelledby="related-connectors-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow left="EXPLORE MORE" right="RELATED CONNECTORS" />
            <div className="mt-5 flex flex-wrap items-baseline justify-between gap-4">
              <h2
                id="related-connectors-title"
                className="text-display-sm md:text-display-md"
              >
                You might be interested in
              </h2>
              <a
                href="/integrations"
                className="link-quiet text-sm text-muted-foreground hover:text-foreground"
              >
                All {connectorList.length} integrations
              </a>
            </div>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <li key={item.slug} className="flex">
                  <a
                    href={connectorPath(item.slug)}
                    className="group flex w-full flex-col justify-between border border-border bg-card p-6 transition-colors hover:border-foreground/45 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:bg-ink-900"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <span
                          aria-hidden="true"
                          className="grid size-9 shrink-0 place-items-center border border-border bg-background font-mono text-xs font-medium text-foreground"
                        >
                          {monogram(item.name)}
                        </span>
                        <ArrowUpRight
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
                        />
                      </div>
                      <h3 className="mt-4 text-[17px] font-medium text-foreground">
                        {item.name}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                        {item.tagline}
                      </p>
                    </div>
                    <p className="mt-4 border-t border-border pt-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      {item.category}
                    </p>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <EditorialCta
          eyebrow="GET STARTED"
          title={`Connect ${connector.name} to ${name} today`}
          description="14-day free trial with no credit card required. Unlimited members from Growth up and unlimited uncounted AI replies with your own model key."
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/demo", label: "Talk to us" }}
        />
      </main>
      <Footer />
    </>
  );
}
