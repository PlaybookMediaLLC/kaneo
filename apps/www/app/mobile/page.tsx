import type { Metadata } from "next";
import { AppleIcon } from "@/components/icons/apple-icon";
import { Footer } from "@/components/landing/footer";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { Button } from "@/components/ui/button";
import { withSocialMetadata } from "@/lib/metadata";
import { appStoreUrl } from "@/lib/product";

export const metadata: Metadata = withSocialMetadata({
  title: "iPhone and iPad app",
  description:
    "Boards, task details, My tasks, notifications and activity on iPhone and iPad, with Kaneo Cloud or your own server.",
  alternates: { canonical: "/mobile" },
});

// Facts from apps/docs/core/functional/mobile-app.mdx.
const points = [
  {
    title: "Your work, away from your desk",
    body: "Boards, task details, My tasks, notifications and activity. Descriptions save as you type.",
  },
  {
    title: "Cloud or self-hosted",
    body: "Free with Kaneo Cloud. Connecting your own server is a one-time purchase per person.",
  },
  {
    title: "Same sign-in as the web",
    body: "Email, sign-in codes, browser sign-in for GitHub, Google, Discord and SSO, or an API key.",
  },
  {
    title: "Open source",
    body: "The app's code is in the repository, so you can build it yourself.",
  },
];

export default function MobilePage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <section className="px-6 pt-16 pb-12 md:pt-24">
          <div className="mx-auto w-full max-w-6xl">
            <PageIntro
              eyebrow="Mobile"
              title="Take your boards with you"
              description="The iPhone and iPad app covers the work you do away from your desk."
            >
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                {appStoreUrl && (
                  <Button
                    size="lg"
                    className="h-12 gap-2 px-5"
                    render={<a href={appStoreUrl} />}
                  >
                    <AppleIcon className="size-4" />
                    Download on the App Store
                  </Button>
                )}
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 px-5"
                  render={<a href="/docs/core/functional/mobile-app" />}
                >
                  Read the mobile guide
                </Button>
              </div>
            </PageIntro>
          </div>
        </section>
        <section className="px-6 pb-20" aria-label="Mobile app features">
          <ul className="mx-auto grid w-full max-w-6xl gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {points.map((point) => (
              <li key={point.title} className="bg-background p-6">
                <h2 className="font-medium">{point.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {point.body}
                </p>
              </li>
            ))}
          </ul>
        </section>
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
