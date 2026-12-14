import { ArrowUpRight, Check } from "lucide-react";
import type { Metadata } from "next";
import { FeaturesNav } from "@/components/landing/features-nav";
import { Footer } from "@/components/landing/footer";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { featureGroups } from "@/lib/features";
import { withSocialMetadata } from "@/lib/metadata";
import { SectionNav } from "@/components/landing/section-nav";
import { featuresNav } from "@/lib/section-navs";

export const metadata: Metadata = withSocialMetadata({
  title: "Features",
  description:
    "Every feature in one list: channels, shared inbox, AI and automation, customers, reporting, self-service, feedback and roadmap, projects, and security.",
  alternates: { canonical: "/features" },
});

export default function FeaturesPage() {
  return (
    <>
      <Navbar />
      <SectionNav {...featuresNav} current={"/features"} />
      <main className="min-h-screen bg-background text-foreground">
        <section className="pt-12 pb-12 md:pt-16">
          <div className="container-site">
            <PageIntro
              title="Everything you need to support, listen and ship"
              description="Support, feedback and project work in one product, with AI replies included in every plan."
            />
          </div>
        </section>
        <div className="container-site grid gap-10 pb-24 md:grid-cols-[12rem_1fr]">
          <FeaturesNav
            groups={[
              ...featureGroups.map(({ id, title }) => ({ id, title })),
              { id: "developers", title: "For developers" },
            ]}
          />
          <div className="divide-y border-y">
            {featureGroups.map((group) => (
              <section
                key={group.id}
                id={group.id}
                className="py-10"
                aria-labelledby={`${group.id}-title`}
              >
                <div className="flex items-baseline justify-between gap-4">
                  <h2 id={`${group.id}-title`} className="text-display-sm">
                    {group.title}
                  </h2>
                  <a
                    href={group.href}
                    className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-foreground link-quiet"
                  >
                    Learn more
                    <span className="sr-only"> about {group.title}</span>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </a>
                </div>
                <ul className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm">
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {/* Programmatic and API-first endpoints, listed once instead of under every group. */}
            <section
              id="developers"
              className="py-10"
              aria-labelledby="developers-title"
            >
              <div className="flex items-baseline justify-between gap-4">
                <h2 id="developers-title" className="text-display-sm">
                  For developers
                </h2>
                <a
                  href="/api-reference"
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-foreground link-quiet"
                >
                  API reference
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </a>
              </div>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                Every shipped Admin UI workflow — including macros, SLA
                policies, DAG workflows, guardrails, action approvals, BYOK
                budgets, Help Center authoring, and status incidents — is also
                accessible through the REST API, webhooks, and MCP server,
                alongside these programmatic endpoints.
              </p>
              <ul className="mt-6 flex flex-wrap gap-2">
                {[
                  ...new Set(featureGroups.flatMap((group) => group.api ?? [])),
                ].map((item) => (
                  <li
                    key={item}
                    className="rounded-full px-3 py-1 text-[13px] text-muted-foreground ring-1 ring-foreground/10"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
