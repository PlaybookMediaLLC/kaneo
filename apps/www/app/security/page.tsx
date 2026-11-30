import type { Metadata } from "next";
import { Footer } from "@/components/landing/footer";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { withSocialMetadata } from "@/lib/metadata";

export const metadata: Metadata = withSocialMetadata({
  title: "Security",
  description:
    "Roles and permissions, API keys with expiry, SSO, audit logs, GDPR export and erasure, retention policies, row-level security for support data and self-hosting.",
  alternates: { canonical: "/security" },
});

// Controls that exist in code today. No certifications are claimed.
const controls = [
  {
    title: "Roles and permissions",
    body: "Built-in roles and a shared permission vocabulary. The API enforces every permission; hiding a button is never the check.",
  },
  {
    title: "API keys you control",
    body: "API keys act as the person who created them, can carry an expiry date, and can be revoked at any time.",
  },
  {
    title: "Single sign-on",
    body: "Sign in through your identity provider with OAuth, including back-channel logout.",
  },
  {
    title: "Audit log",
    body: "Sensitive changes are recorded with who made them and when.",
  },
  {
    title: "Workspace isolation",
    body: "Support, feedback and help-center data is protected by row-level security in PostgreSQL, and every request is scoped to one workspace.",
  },
  {
    title: "Privacy tooling",
    body: "Export a customer's data, erase it, redact messages and set retention policies.",
  },
  {
    title: "Abuse protection",
    body: "Spam and IP blocks, anti-spam checks and verified identity for the widget.",
  },
  {
    title: "Self-hosting",
    body: "Run it on your own servers, so customer data never leaves infrastructure you control.",
  },
];

export default function SecurityPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <section className="px-6 pt-16 pb-12 md:pt-24">
          <div className="mx-auto w-full max-w-6xl">
            <PageIntro
              eyebrow="Security"
              title="Your customers' data, under your control"
              description="Security controls built into the product, and the option to run it entirely on your own infrastructure."
            />
          </div>
        </section>
        <section className="px-6 pb-20" aria-label="Security controls">
          <ul className="mx-auto grid w-full max-w-6xl gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {controls.map((control) => (
              <li key={control.title} className="bg-background p-6">
                <h2 className="font-medium">{control.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {control.body}
                </p>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-10 w-full max-w-6xl text-sm text-muted-foreground">
            Found a vulnerability?{" "}
            <a
              href="https://github.com/usekaneo/kaneo/security/advisories/new"
              className="text-primary underline underline-offset-4"
            >
              Report it privately
            </a>
            .
          </p>
        </section>
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
