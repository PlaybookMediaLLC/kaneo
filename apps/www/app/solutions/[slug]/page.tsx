import { ArrowUpRight, Check } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/landing/footer";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { productPages, productPath } from "@/lib/features";
import { withSocialMetadata } from "@/lib/metadata";
import { solutionPath, solutions } from "@/lib/solutions";

type Params = { slug: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return solutions.map((solution) => ({ slug: solution.id }));
}

const find = (slug: string) => solutions.find((item) => item.id === slug);

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const solution = find((await params).slug);
  if (!solution) return {};
  return withSocialMetadata({
    title: `For ${solution.label.toLowerCase()}`,
    description: `${solution.heading} ${solution.bullets.join(". ")}.`,
    alternates: { canonical: solutionPath(solution.id) },
  });
}

export default async function SolutionPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const solution = find((await params).slug);
  if (!solution) notFound();
  const related = productPages.filter((page) =>
    solution.products.includes(page.slug),
  );
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <section className="px-6 pt-16 pb-16 md:pt-24">
          <div className="mx-auto w-full max-w-6xl">
            <PageIntro eyebrow={solution.label} title={solution.heading} />
            <ul className="mt-10 grid gap-4 md:grid-cols-3">
              {solution.bullets.map((bullet) => (
                <li
                  key={bullet}
                  className="flex items-start gap-3 rounded-xl border bg-card p-5 text-sm"
                >
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  {bullet}
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="px-6 pb-20" aria-labelledby="solution-products">
          <div className="mx-auto w-full max-w-6xl">
            <h2
              id="solution-products"
              className="text-2xl font-medium tracking-tight"
            >
              What you'll use
            </h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {related.map((page) => (
                <li key={page.slug}>
                  <a
                    href={productPath(page.slug)}
                    className="group flex h-full items-start justify-between gap-4 rounded-xl border bg-card p-6 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  >
                    <span>
                      <span className="font-medium">{page.name}</span>
                      <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                        {page.description}
                      </span>
                    </span>
                    <ArrowUpRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ul>
            <a
              href={solution.href}
              className="mt-8 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Read the guide
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
