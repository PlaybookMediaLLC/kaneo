import { brand } from "@kaneo/branding";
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

const field =
  "mt-1.5 h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

// Native mailto form: the message opens in the visitor's mail app, so no form backend or tracking is needed.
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
              description="Tell us about your team. We'll reply by email with a walkthrough, a managed instance quote or help self-hosting."
            />
            <form
              action={`mailto:${brand.supportEmail}?subject=${encodeURIComponent("Demo request")}`}
              method="post"
              encType="text/plain"
              className="space-y-5 rounded-xl border bg-card p-6"
            >
              <label className="block text-sm font-medium">
                Name
                <input
                  name="name"
                  required
                  autoComplete="name"
                  className={field}
                />
              </label>
              <label className="block text-sm font-medium">
                Work email
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  className={field}
                />
              </label>
              <label className="block text-sm font-medium">
                Team size
                <select name="team-size" className={field} defaultValue="2-10">
                  <option>1</option>
                  <option>2-10</option>
                  <option>11-50</option>
                  <option>51+</option>
                </select>
              </label>
              <label className="block text-sm font-medium">
                What would you like to see?
                <textarea
                  name="message"
                  rows={4}
                  className={`${field} h-auto py-2`}
                />
              </label>
              <Button type="submit" size="lg" className="h-11 w-full">
                Open in your email app
              </Button>
              <p className="text-xs text-muted-foreground">
                Or write to{" "}
                <a
                  href={`mailto:${brand.supportEmail}`}
                  className="underline underline-offset-4"
                >
                  {brand.supportEmail}
                </a>
                .
              </p>
            </form>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
