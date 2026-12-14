import { brand } from "@kaneo/branding";
import { Check } from "lucide-react";
import type { Metadata } from "next";
import { SalesForm } from "@/components/contact-sales/sales-form";
import { FrameMarked, SectionEyebrow } from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Contact sales",
  description: `Talk to the ${name} team about Enterprise dedicated EU instances, OAuth SSO, high-volume AI reply packs, and migrations from Intercom or Zendesk.`,
  alternates: { canonical: "/contact-sales" },
});

const enterpriseHighlights = [
  "Dedicated single-tenant instance with its own PostgreSQL database hosted in the EU",
  "Single sign-on with your identity provider (OAuth SSO + back-channel logout)",
  "Unlimited teammates with zero per-seat fees from Growth up",
  "Custom AI reply volume or $0 unlimited replies on your own provider key (BYOK)",
  "Hands-on migration support from Intercom, Zendesk, Help Scout, or Jira/Linear",
];

const quickFacts = [
  { label: "Response", value: "Direct reply from product & engineering" },
  { label: "Self-serve", value: "14-day free trial with zero card required" },
  { label: "Security", value: "PostgreSQL RLS, audit log & GDPR tooling" },
];

export default function ContactSalesPage() {
  const bookingUrl = process.env.NEXT_PUBLIC_BOOKING_URL;

  return (
    <>
      <Navbar />
      <main className="min-h-screen overflow-x-clip bg-background text-foreground">
        <section className="py-14 md:py-20 lg:py-24">
          <div className="container-site">
            <div className="grid gap-12 lg:grid-cols-[1fr_1.05fr] lg:items-start">
              <div>
                <SectionEyebrow
                  left="CONTACT SALES"
                  right="ENTERPRISE &amp; MIGRATIONS"
                  accent
                />
                <h1 className="mt-6 text-display-md text-balance md:text-display-xl">
                  Talk to the team building {name}
                </h1>
                <p className="mt-5 max-w-xl text-pretty text-[17px] leading-relaxed text-muted-foreground">
                  Share your team size and current stack in two quick steps.
                  We&apos;ll prepare a focused walkthrough, migration plan, or
                  Enterprise quote — no scripted sales funnel.
                </p>

                <ul className="mt-8 space-y-3 border-t border-border pt-8 text-[15px]">
                  {enterpriseHighlights.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <Check
                        className="mt-1 size-4 shrink-0 text-foreground"
                        aria-hidden="true"
                      />
                      <span className="text-foreground/90">{item}</span>
                    </li>
                  ))}
                </ul>

                <dl className="mt-10 grid gap-4 border-t border-border pt-8 sm:grid-cols-3">
                  {quickFacts.map((fact) => (
                    <div key={fact.label}>
                      <dt className="eyebrow-mono">{fact.label}</dt>
                      <dd className="mt-1.5 text-sm text-muted-foreground">
                        {fact.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <p className="mt-8 text-sm text-muted-foreground">
                  Prefer to model pricing first?{" "}
                  <a
                    href="/roi-calculator"
                    className="link-quiet text-foreground"
                  >
                    Open the 3-year ROI calculator
                  </a>{" "}
                  or{" "}
                  <a href="/pricing" className="link-quiet text-foreground">
                    compare every plan
                  </a>
                  .
                </p>
              </div>

              <FrameMarked tone="signal" className="p-6 md:p-8">
                <SalesForm bookingUrl={bookingUrl} />
              </FrameMarked>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
