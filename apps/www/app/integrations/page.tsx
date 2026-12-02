import type { Metadata } from "next";
import { Footer } from "@/components/landing/footer";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { SectionNav } from "@/components/landing/section-nav";
import { integrationCount, integrationGroups } from "@/lib/integrations";
import { withSocialMetadata } from "@/lib/metadata";

export const metadata: Metadata = withSocialMetadata({
  title: "Integration directory",
  description:
    "Connect Slack, GitHub, Jira, Linear, Zendesk, Intercom, HubSpot, Stripe, Zapier, n8n and more, or build on the REST API, webhooks and MCP.",
  alternates: { canonical: "/integrations" },
});

const anchor = (title: string) =>
  title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

// A directory in the site's card language: a section per category, a tile per integration with
// a lettermark (we don't show third-party logos) and its name.
export default function IntegrationsPage() {
  return (
    <>
      <Navbar />
      <SectionNav
        title="Integrations"
        href="/integrations"
        links={integrationGroups.map((group) => ({
          label: group.title,
          href: `#${anchor(group.title)}`,
        }))}
      />
      <main className="min-h-screen bg-background text-foreground">
        <section className="container-site pt-12 pb-12 md:pt-16 md:pb-14">
          <PageIntro
            title="Works with the tools you already run"
            description={`${integrationCount} integrations and an open API for everything else.`}
          />
        </section>
        <div className="container-site space-y-16 pb-20 md:space-y-20 md:pb-28">
          {integrationGroups.map((group) => (
            <section
              key={group.title}
              id={anchor(group.title)}
              aria-labelledby={`${anchor(group.title)}-title`}
            >
              <div className="flex items-baseline justify-between gap-6">
                <h2
                  id={`${anchor(group.title)}-title`}
                  className="text-display-sm"
                >
                  {group.title}
                </h2>
                <p className="shrink-0 text-[14px] text-muted-foreground">
                  {group.items.length}
                </p>
              </div>
              <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {group.items.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-3 rounded-2xl border bg-card p-4"
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-9 shrink-0 place-items-center rounded-lg border bg-background text-[15px] text-foreground/80"
                    >
                      {item.charAt(0)}
                    </span>
                    <span className="min-w-0 text-[15px] leading-tight">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
            Connecting OAuth apps such as Jira, Linear, Zendesk or HubSpot needs
            your own app credentials, set through the API. Need something else?{" "}
            <a href="/api-reference" className="text-foreground link-quiet">
              Read the API reference
            </a>
            .
          </p>
        </div>
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
