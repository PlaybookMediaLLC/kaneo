import { brand } from "@kaneo/branding";
import { CalendarDays, Mail } from "lucide-react";
import type { Metadata } from "next";
import { CopyButton } from "@/components/landing/copy-button";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { withSocialMetadata } from "@/lib/metadata";
import { SectionNav } from "@/components/landing/section-nav";
import { companyNav } from "@/lib/section-navs";

export const metadata: Metadata = withSocialMetadata({
  title: "Talk to us",
  description:
    "Ask about Enterprise or a walkthrough of support, feedback and projects for your team.",
  alternates: { canonical: "/demo" },
});

// A prefilled email works with any mail setup, including webmail, and needs no form backend.
const body = [
  "Team size:",
  "What we use today:",
  "What we'd like to see:",
].join("\n\n");
const mailto = `mailto:${brand.supportEmail}?subject=${encodeURIComponent("Demo request")}&body=${encodeURIComponent(body)}`;

// A booking page (Cal.com or similar), set per build. Unset: email is the only way in.
const bookingUrl = process.env.NEXT_PUBLIC_BOOKING_URL;

const topics = [
  "A walkthrough of the inbox, AI assistant and feedback boards",
  "A quote for Enterprise: your own instance, domain and SSO",
  "Help moving over from the tool you use today",
];

export default function DemoPage() {
  return (
    <>
      <Navbar />
      <SectionNav {...companyNav} current={"/demo"} />
      <main className="min-h-screen bg-background text-foreground">
        <section className="pt-12 pb-24 md:pt-16">
          <div className="container-site grid gap-12 md:grid-cols-2">
            <PageIntro
              eyebrow="Talk to us"
              title="See it with your own workflow"
              description={
                bookingUrl
                  ? "Book a call, or tell us about your team and we'll reply by email."
                  : "Tell us about your team and we'll reply by email."
              }
            />
            <div className="rounded-xl border bg-card p-6">
              <h2 className="font-medium tracking-[-0.01em]">
                We can help with
              </h2>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                {topics.map((topic) => (
                  <li key={topic}>{topic}</li>
                ))}
              </ul>
              {bookingUrl && (
                <Button
                  size="lg"
                  className={`mt-8 h-11 w-full gap-2 ${track("Talk to us", "demo-booking")}`}
                  render={<a href={bookingUrl} />}
                >
                  <CalendarDays className="size-4" aria-hidden="true" />
                  Book a call
                </Button>
              )}
              <Button
                size="lg"
                variant={bookingUrl ? "outline" : "default"}
                className={`${bookingUrl ? "mt-3" : "mt-8"} h-11 w-full gap-2 ${track("Talk to us", "demo-email")}`}
                render={<a href={mailto} />}
              >
                <Mail className="size-4" aria-hidden="true" />
                Email us
              </Button>
              {/* Without a mail app the link above does nothing, so the address is shown too. */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2">
                <span className="text-sm font-medium">
                  {brand.supportEmail}
                </span>
                <CopyButton text={brand.supportEmail} label="Copy address" />
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
