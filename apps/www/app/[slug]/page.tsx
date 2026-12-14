import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FinCostSlider } from "@/components/comparisons/fin-cost-slider";
import { ComparisonPage } from "@/components/landing/comparison-page";
import {
  RedirectPage,
  redirectMetadata,
} from "@/components/landing/redirect-page";
import {
  alternativePath,
  comparisonList,
  comparisons,
} from "@/lib/comparisons";
import { retiredComparisons } from "@/lib/redirects";

type Params = { slug: string };

function socialImageFor(slug: string): string {
  const candidate = `/images/og/alternatives/${slug}.png`;
  const full = path.join(process.cwd(), "public", candidate);
  return existsSync(full) ? candidate : "/images/og/site.png";
}

export function generateStaticParams(): Params[] {
  return [
    ...comparisonList.map((comparison) => comparison.slug),
    ...Object.keys(retiredComparisons),
  ].map((slug) => ({ slug: `${slug}-alternative` }));
}

function lookup(slug: string) {
  return comparisons[slug.replace(/-alternative$/, "")];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const moved = retiredComparisons[slug.replace(/-alternative$/, "")];
  if (moved) return redirectMetadata(moved);
  const data = lookup(slug);
  if (!data) return {};
  const ogImage = socialImageFor(data.slug);

  return {
    title: data.title,
    description: data.description,
    alternates: { canonical: alternativePath(data.slug) },
    openGraph: {
      type: "article",
      siteName: "Kaneo",
      images: [ogImage],
      title: `${data.title} | Kaneo`,
      description: data.description,
      url: `https://kaneo.app${alternativePath(data.slug)}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${data.title} | Kaneo`,
      description: data.description,
      images: [ogImage],
    },
  };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const moved = retiredComparisons[slug.replace(/-alternative$/, "")];
  if (moved) return <RedirectPage to={moved} />;
  const data = lookup(slug);
  if (!data) notFound();

  return (
    <ComparisonPage
      data={data}
      afterTable={data.slug === "fin" ? <FinCostSlider /> : undefined}
    />
  );
}
