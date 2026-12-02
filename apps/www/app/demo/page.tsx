import { brand } from "@kaneo/branding";
import { Mail } from "lucide-react";
import type { Metadata } from "next";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { Button } from "@/components/ui/button";
import { withSocialMetadata } from "@/lib/metadata";

export const metadata: Metadata = withSocialMetadata({
  title: "Talk to us",
  description:
    "Ask about a managed instance, self-hosting or a walkthrough of support, feedback and projects for your team.",
  alternates: { canonical: "/demo" },
});

// A prefilled email works with any mail setup, including webmail, and needs no form backend.
const body = [
  "Team size:",
  "What we use today:",
  "What we'd like to see:",
].join("\n\n");
const mailto = `mailto:${brand.supportEmail}?subject=${encodeURIComponent("Demo request")}&body=${encodeURIComponent(body)}`;

const topics = [
  "A walkthrough of the inbox, AI assistant and feedback boards",
  "A quote for a managed instance on your own domain",
  "Help planning a self-hosted deployment",
];

export default function DemoPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <section className="px-6 pt-16 pb-24 md:pt-24">
          <div className="mx-auto grid w-full max-w-6xl gap-12 md:grid-cols-2">
            <PageIntro
              eyebrow="Talk to us"
              title="See it with your own workflow"
              description="Tell us about your team and we'll reply by email."
            />
            <div className="rounded-xl border bg-card p-6">
              <h2 className="font-medium">We can help with</h2>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                {topics.map((topic) => (
                  <li key={topic}>{topic}</li>
                ))}
              </ul>
              <Button
                size="lg"
                className="mt-8 h-11 w-full gap-2"
                render={<a href={mailto} />}
              >
                <Mail className="size-4" aria-hidden="true" />
                Email us
              </Button>
              <p className="mt-3 text-xs text-muted-foreground">
                Opens a prefilled email to{" "}
                <span className="font-medium text-foreground">
                  {brand.supportEmail}
                </span>
                . You can also copy the address into any mail app.
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
