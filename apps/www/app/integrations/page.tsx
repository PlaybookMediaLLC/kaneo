import type { Metadata } from "next";
import { Footer } from "@/components/landing/footer";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { integrationCount, integrationGroups } from "@/lib/integrations";
import { withSocialMetadata } from "@/lib/metadata";

export const metadata: Metadata = withSocialMetadata({
  title: "Integration directory",
  description:
    "Connect Slack, GitHub, Jira, Linear, Zendesk, Intercom, HubSpot, Stripe, Zapier, n8n and more, or build on the REST API, webhooks and MCP.",
  alternates: { canonical: "/integrations" },
});

export default function IntegrationsPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <section className="px-6 pt-16 pb-12 md:pt-24">
          <div className="mx-auto w-full max-w-6xl">
            <PageIntro
              eyebrow="Integrations"
              title="Works with the tools you already run"
              description={`${integrationCount} integrations and an open API for everything else.`}
            />
          </div>
        </section>
        <section className="px-6 pb-24" aria-label="Integration list">
          <div className="mx-auto w-full max-w-6xl space-y-12">
            {integrationGroups.map((group) => (
              <div key={group.title}>
                <h2 className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  {group.title}
                </h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {group.items.map((item) => (
                    <li
                      key={item}
                      className="rounded-xl border bg-card px-4 py-5 text-sm font-medium"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="text-sm text-muted-foreground">
              Connecting OAuth apps such as Jira, Linear, Zendesk or HubSpot
              needs your own app credentials, set through the API. Need
              something else?{" "}
              <a
                href="/api-reference"
                className="text-primary underline underline-offset-4"
              >
                Read the API reference
              </a>{" "}
              or{" "}
              <a
                href="/plugins"
                className="text-primary underline underline-offset-4"
              >
                write a plugin
              </a>
              .
            </p>
          </div>
        </section>
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
