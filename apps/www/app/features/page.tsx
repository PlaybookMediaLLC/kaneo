import { ArrowUpRight, Check } from "lucide-react";
import type { Metadata } from "next";
import { ApiList } from "@/components/landing/api-list";
import { Footer } from "@/components/landing/footer";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { featureGroups } from "@/lib/features";
import { withSocialMetadata } from "@/lib/metadata";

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
      <main className="min-h-screen bg-background text-foreground">
        <section className="px-6 pt-16 pb-12 md:pt-24">
          <div className="mx-auto w-full max-w-6xl">
            <PageIntro
              eyebrow="Features"
              title="Everything you need to support, listen and ship"
              description="Support, feedback and project work in one open-source product, hosted by us or by you."
            />
          </div>
        </section>
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 pb-24 md:grid-cols-[12rem_1fr]">
          <nav aria-label="Feature groups" className="hidden md:block">
            <ul className="sticky top-24 space-y-1 text-sm">
              {featureGroups.map((group) => (
                <li key={group.id}>
                  <a
                    href={`#${group.id}`}
                    className="block rounded-md px-2 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    {group.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="divide-y border-y">
            {featureGroups.map((group) => (
              <section
                key={group.id}
                id={group.id}
                className="scroll-mt-24 py-10"
                aria-labelledby={`${group.id}-title`}
              >
                <div className="flex items-baseline justify-between gap-4">
                  <h2
                    id={`${group.id}-title`}
                    className="text-2xl font-medium tracking-tight"
                  >
                    {group.title}
                  </h2>
                  <a
                    href={group.href}
                    className="inline-flex min-h-11 items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
                  >
                    Learn more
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
                <ApiList items={group.api ?? []} />
              </section>
            ))}
          </div>
        </div>
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
