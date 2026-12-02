import type { Metadata } from "next";
import { Footer } from "@/components/landing/footer";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { withSocialMetadata } from "@/lib/metadata";
import { SectionNav } from "@/components/landing/section-nav";
import { trustNav } from "@/lib/section-navs";

export const metadata: Metadata = withSocialMetadata({
  title: "Security",
  description:
    "Roles and permissions, API keys with expiry, GDPR export and erasure, retention policies, row-level security for support data, and SSO with your identity provider on Enterprise.",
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
    body: "On Enterprise, sign in through your identity provider with OAuth, including back-channel logout.",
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
];

export default function SecurityPage() {
  return (
    <>
      <Navbar />
      <SectionNav {...trustNav} current={"/security"} />
      <main className="min-h-screen bg-background text-foreground">
        <section className="pt-12 pb-12 md:pt-16">
          <div className="container-site">
            <PageIntro
              eyebrow="Security"
              title="Your customers' data, under your control"
              description="Security controls built into the product, with a dedicated instance in the EU on Enterprise."
            />
          </div>
        </section>
        <section className="pb-20" aria-label="Security controls">
          <div className="container-site">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {controls.map((control) => (
                <li
                  key={control.title}
                  className="rounded-2xl border bg-card p-6"
                >
                  <h2 className="text-[17px] tracking-[-0.01em]">
                    {control.title}
                  </h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                    {control.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <p className="container-site mt-10 text-[15px] text-muted-foreground">
            Found a vulnerability?{" "}
            <a
              href="mailto:support@kaneo.app?subject=Security%20report"
              className="text-foreground link-quiet"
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
